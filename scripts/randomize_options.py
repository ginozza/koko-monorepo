#!/usr/bin/env python3
"""
randomize_options.py

Randomizes multiple-choice questions (MCQ) and exam questions across
Koko LMS course catalogs, JSON files, and PostgreSQL database.

Eliminates the bias where the majority of correct answers are option 'A' (index 0).
Preserves 1-to-1 mapping with option explanations, keeps anchor options
("Todas las anteriores", "Ninguna de las anteriores") in their proper position,
and guarantees semantic correctness via pre-write assertions.

Usage examples:
  1. Dry run on JSON course directory:
     python scripts/randomize_options.py --dir courses/so/json-ready-courses --dry-run

  2. Randomize in-place with backups:
     python scripts/randomize_options.py --dir courses/so/json-ready-courses

  3. Randomize a single file:
     python scripts/randomize_options.py --file courses/so/json-ready-courses/os-gestion-procesos.json

  4. Connect directly to PostgreSQL:
     python scripts/randomize_options.py --db --host localhost --dbname koko --user koko --password koko

  5. Generate a standalone SQL migration file:
     python scripts/randomize_options.py --dir courses/so/json-ready-courses --generate-sql randomize_options.sql
"""

import argparse
import copy
import glob
import json
import os
import random
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

ANCHOR_REGEX = re.compile(
    r'^(todas|ninguna|ambas).*anteriores|todas son correctas|ninguna es correcta|todas las opciones anteriores',
    re.IGNORECASE
)

def randomize_activity_mcq(act, target_pos=None):
    """
    Randomizes options of an MCQ activity in-place.
    Returns True if modified, False otherwise.
    """
    opts = act.get('options')
    if not opts or not isinstance(opts, list) or len(opts) < 2:
        return False

    ci = act.get('correctIndexes')
    if not isinstance(ci, list) or len(ci) == 0:
        if 'correctIndex' in act and isinstance(act['correctIndex'], int):
            ci = [act['correctIndex']]
        else:
            ci = [0]

    expls = act.get('optionExplanations', [])
    has_expls = isinstance(expls, list) and len(expls) == len(opts)

    # Verification snapshot
    expected_correct_texts = [opts[i] for i in ci if i < len(opts)]
    expected_correct_expls = [expls[i] for i in ci if i < len(expls)] if has_expls else []

    # Check for anchor at last position (e.g. "Todas las anteriores")
    has_anchor = bool(ANCHOR_REGEX.search(str(opts[-1]).strip()))
    n_shuffle = len(opts) - 1 if (has_anchor and len(opts) > 2) else len(opts)

    indices = list(range(n_shuffle))

    # Balanced positioning for single-answer MCQs
    if target_pos is not None and target_pos < n_shuffle and len(ci) == 1 and ci[0] < n_shuffle:
        correct_orig = ci[0]
        indices.remove(correct_orig)
        random.shuffle(indices)
        perm = indices[:target_pos] + [correct_orig] + indices[target_pos:]
    else:
        perm = indices[:]
        random.shuffle(perm)

    if has_anchor and len(opts) > 2:
        perm.append(len(opts) - 1)

    # Build new arrays
    new_opts = [opts[i] for i in perm]
    new_ci = sorted([perm.index(i) for i in ci if i < len(opts)])

    # Pre-write safety assertion
    new_correct_texts = [new_opts[i] for i in new_ci]
    if new_correct_texts != expected_correct_texts:
        raise ValueError(
            f"Safety assertion failed for activity '{act.get('id')}': "
            f"Expected {expected_correct_texts}, got {new_correct_texts}"
        )

    act['options'] = new_opts
    act['correctIndexes'] = new_ci

    if 'correctIndex' in act:
        act['correctIndex'] = new_ci[0] if new_ci else 0

    if has_expls:
        new_expls = [expls[i] for i in perm]
        new_correct_expls = [new_expls[i] for i in new_ci]
        if new_correct_expls != expected_correct_expls:
            raise ValueError(
                f"Explanation assertion failed for activity '{act.get('id')}': "
                f"Expected {expected_correct_expls}, got {new_correct_expls}"
            )
        act['optionExplanations'] = new_expls

    return True

def randomize_exam_question(q, target_pos=None):
    """
    Randomizes options of an exam question in-place.
    Returns True if modified, False otherwise.
    """
    opts = q.get('options')
    if not opts or not isinstance(opts, list) or len(opts) < 2:
        return False

    ci = q.get('correctIndex', 0)
    if not isinstance(ci, int) or ci < 0 or ci >= len(opts):
        ci = 0

    expected_correct_text = opts[ci]

    has_anchor = bool(ANCHOR_REGEX.search(str(opts[-1]).strip()))
    n_shuffle = len(opts) - 1 if (has_anchor and len(opts) > 2) else len(opts)

    indices = list(range(n_shuffle))

    if target_pos is not None and target_pos < n_shuffle and ci < n_shuffle:
        indices.remove(ci)
        random.shuffle(indices)
        perm = indices[:target_pos] + [ci] + indices[target_pos:]
    else:
        perm = indices[:]
        random.shuffle(perm)

    if has_anchor and len(opts) > 2:
        perm.append(len(opts) - 1)

    new_opts = [opts[i] for i in perm]
    new_ci = perm.index(ci)

    if new_opts[new_ci] != expected_correct_text:
        raise ValueError(
            f"Exam question assertion failed for question '{q.get('id')}': "
            f"Expected {expected_correct_text}, got {new_opts[new_ci]}"
        )

    q['options'] = new_opts
    q['correctIndex'] = new_ci

    if 'correctIndexes' in q and isinstance(q['correctIndexes'], list):
        q['correctIndexes'] = [perm.index(i) for i in q['correctIndexes'] if i < len(opts)]

    if 'optionExplanations' in q and isinstance(q['optionExplanations'], list) and len(q['optionExplanations']) == len(opts):
        q['optionExplanations'] = [q['optionExplanations'][i] for i in perm]

    return True

def process_course_object(course_data, balanced=True, stats=None):
    """
    Iterates through a course structure (dict or list of courses)
    and randomizes all MCQs and Exam questions.
    """
    if stats is None:
        stats = {
            'mcqs': 0,
            'exam_questions': 0,
            'old_dist': Counter(),
            'new_dist': Counter()
        }

    courses = course_data if isinstance(course_data, list) else [course_data]

    # Pre-count questions to generate balanced targets
    total_single_mcqs = 0
    for course in courses:
        for cls in course.get('classes', []):
            for act in cls.get('activities', []):
                if act.get('type') == 'mcq' and act.get('options') and len(act.get('options')) >= 2:
                    total_single_mcqs += 1
                elif act.get('type') == 'exam' and act.get('examQuestions'):
                    for q in act.get('examQuestions', []):
                        if q.get('options') and len(q.get('options')) >= 2:
                            total_single_mcqs += 1

    # Generate balanced round-robin sequence
    target_sequence = []
    if balanced and total_single_mcqs > 0:
        while len(target_sequence) < total_single_mcqs:
            batch = [0, 1, 2, 3]
            random.shuffle(batch)
            target_sequence.extend(batch)

    target_idx = 0

    for course in courses:
        for cls in course.get('classes', []):
            for act in cls.get('activities', []):
                act_type = act.get('type')

                # MCQ Activities
                if act_type == 'mcq' and act.get('options'):
                    old_ci = tuple(act.get('correctIndexes', [0]))
                    for idx in old_ci:
                        stats['old_dist'][idx] += 1

                    target = target_sequence[target_idx] if balanced and target_idx < len(target_sequence) else None
                    target_idx += 1

                    if randomize_activity_mcq(act, target_pos=target):
                        stats['mcqs'] += 1
                        for idx in act.get('correctIndexes', []):
                            stats['new_dist'][idx] += 1

                # Exam Activities
                elif act_type == 'exam' and act.get('examQuestions'):
                    for q in act.get('examQuestions', []):
                        if q.get('options'):
                            old_ci = q.get('correctIndex', 0)
                            stats['old_dist'][old_ci] += 1

                            target = target_sequence[target_idx] if balanced and target_idx < len(target_sequence) else None
                            target_idx += 1

                            if randomize_exam_question(q, target_pos=target):
                                stats['exam_questions'] += 1
                                stats['new_dist'][q.get('correctIndex')] += 1

    return stats

def print_distribution_report(stats):
    """
    Prints a clean, formatted report comparing answer distributions.
    """
    print("\n" + "=" * 60)
    print(" REPORTE DE RANDOMIZACION DE OPCIONES")
    print("=" * 60)
    print(f"Total MCQs procesados:            {stats['mcqs']}")
    print(f"Total Preguntas de Examen:        {stats['exam_questions']}")
    total_q = stats['mcqs'] + stats['exam_questions']
    print(f"Total de preguntas modificadas:   {total_q}")
    print("-" * 60)

    letters = ["A (idx 0)", "B (idx 1)", "C (idx 2)", "D (idx 3)", "E (idx 4)"]

    print(f"{'Opcion':<15} | {'Antes':<20} | {'Despues':<20}")
    print("-" * 60)

    total_old = sum(stats['old_dist'].values()) or 1
    total_new = sum(stats['new_dist'].values()) or 1

    max_idx = max(list(stats['old_dist'].keys()) + list(stats['new_dist'].keys()) + [3])

    for i in range(max_idx + 1):
        label = letters[i] if i < len(letters) else f"Idx {i}"
        cnt_old = stats['old_dist'].get(i, 0)
        pct_old = (cnt_old / total_old) * 100
        cnt_new = stats['new_dist'].get(i, 0)
        pct_new = (cnt_new / total_new) * 100

        print(f"{label:<15} | {cnt_old:>4} ({pct_old:>5.1f}%)        | {cnt_new:>4} ({pct_new:>5.1f}%)")

    print("=" * 60 + "\n")

def process_file(filepath, balanced=True, dry_run=False, backup=True, stats=None):
    """Processes a single JSON file."""
    p = Path(filepath)
    if not p.is_file():
        print(f"[ERROR] Archivo no encontrado: {filepath}")
        return

    with open(p, 'r', encoding='utf-8') as f:
        data = json.load(f)

    local_stats = process_course_object(data, balanced=balanced, stats=stats)

    if not dry_run:
        if backup:
            bak_path = p.with_suffix(p.suffix + '.bak')
            shutil.copy2(p, bak_path)
            print(f"[BACKUP] Creado: {bak_path}")

        with open(p, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"[OK] Guardado: {p}")
    else:
        print(f"[DRY-RUN] Procesado (sin guardar): {p}")

    if stats is None:
        print_distribution_report(local_stats)

    return local_stats

def process_directory(dirpath, balanced=True, dry_run=False, backup=True):
    """Processes all course JSON files in a directory."""
    p = Path(dirpath)
    if not p.is_dir():
        print(f"[ERROR] Directorio no encontrado: {dirpath}")
        return

    files = sorted(list(p.glob("*.json")))
    if not files:
        print(f"[AVISO] No se encontraron archivos .json en {dirpath}")
        return

    stats = {
        'mcqs': 0,
        'exam_questions': 0,
        'old_dist': Counter(),
        'new_dist': Counter()
    }

    for f in files:
        # Skip backup files or challenge files that don't have courses
        if f.name.endswith('.bak') or f.name.endswith('.sql') or 'lab-challenge' in f.name:
            continue
        process_file(f, balanced=balanced, dry_run=dry_run, backup=backup, stats=stats)

    print_distribution_report(stats)

def generate_sql_migration(json_dir_or_file, output_sql_path, balanced=True, apply_json=False):
    """
    Reads courses from JSON files and generates an atomic SQL script
    updating lms_content_catalog and content_items in PostgreSQL.
    Optionally saves the randomized data to the JSON files if apply_json is True.
    """
    p = Path(json_dir_or_file)
    courses = []
    file_records = []

    if p.is_file():
        with open(p, 'r', encoding='utf-8') as f:
            data = json.load(f)
            is_list = isinstance(data, list)
            file_records.append((p, data, is_list))
            courses.extend(data if is_list else [data])
    elif p.is_dir():
        for f in sorted(p.glob("*.json")):
            if 'lab-challenge' in f.name or f.name.endswith('.bak') or f.name.endswith('.sql'):
                continue
            with open(f, 'r', encoding='utf-8') as fh:
                try:
                    d = json.load(fh)
                    is_list = isinstance(d, list)
                    file_records.append((f, d, is_list))
                    courses.extend(d if is_list else [d])
                except Exception as e:
                    print(f"[SKIP] Error leyendo {f.name}: {e}")

    stats = {
        'mcqs': 0,
        'exam_questions': 0,
        'old_dist': Counter(),
        'new_dist': Counter()
    }

    process_course_object(courses, balanced=balanced, stats=stats)

    if apply_json:
        for file_path, data, is_list in file_records:
            with open(file_path, 'w', encoding='utf-8') as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
                f.write("\n")
        print(f"[OK] {len(file_records)} archivos JSON actualizados en sincronia con el SQL.")

    # Collect individual content items updates
    content_updates = []
    for course in courses:
        for cls in course.get('classes', []):
            for act in cls.get('activities', []):
                act_id = act.get('id')
                act_type = act.get('type')
                if not act_id or act_type not in ('mcq', 'exam'):
                    continue

                if act_type == 'mcq' and act.get('options'):
                    extra_data = {
                        'options': act.get('options', []),
                        'correctIndexes': act.get('correctIndexes', [0]),
                        'optionExplanations': act.get('optionExplanations', [])
                    }
                    extra_json = json.dumps(extra_data, ensure_ascii=False).replace("'", "''")
                    content_updates.append((act_id, extra_json))
                elif act_type == 'exam' and act.get('examQuestions'):
                    extra_data = {
                        'examQuestions': act.get('examQuestions', [])
                    }
                    if 'examMode' in act:
                        extra_data['examMode'] = act['examMode']
                    extra_json = json.dumps(extra_data, ensure_ascii=False).replace("'", "''")
                    content_updates.append((act_id, extra_json))

    catalog_json = json.dumps(courses, ensure_ascii=False).replace("'", "''")

    sql_lines = [
        "-- ========================================================",
        "-- Koko LMS: Randomizacion de Opciones de Preguntas (MCQ/Examenes)",
        f"-- Generado automaticamente. Total preguntas actualizadas: {stats['mcqs'] + stats['exam_questions']}",
        "-- ========================================================",
        "BEGIN;",
        "",
        "-- 1. Actualizar el catalogo global lms_content_catalog",
        "INSERT INTO lms_content_catalog (id, payload, updated_at)",
        f"VALUES ('default', '{catalog_json}'::jsonb, NOW())",
        "ON CONFLICT (id) DO UPDATE SET",
        "  payload = EXCLUDED.payload,",
        "  updated_at = NOW();",
        "",
        "-- 2. Actualizar content_items estructurados directamente"
    ]

    for act_id, extra_json in content_updates:
        sql_lines.append(
            f"UPDATE content_items SET extra = extra || '{extra_json}'::jsonb, updated_at = NOW() WHERE id = '{act_id}';"
        )

    sql_lines.extend([
        "",
        "COMMIT;",
        "-- Fin de la transaccion.",
        ""
    ])

    out_p = Path(output_sql_path)
    out_p.parent.mkdir(parents=True, exist_ok=True)
    with open(out_p, 'w', encoding='utf-8') as f:
        f.write("\n".join(sql_lines))

    print(f"[OK] Archivo SQL generado exitosamente: {output_sql_path}")
    print_distribution_report(stats)
    print("Para aplicar en el servidor:")
    print(f"  docker exec -i koko-postgres psql -U koko -d koko < {output_sql_path}")
    print("  o bien:")
    print(f"  psql -h localhost -U koko -d koko -f {output_sql_path}\n")

def process_database(host, port, dbname, user, password, balanced=True, dry_run=False):
    """
    Connects directly to PostgreSQL, reads lms_content_catalog,
    randomizes all MCQs, and commits the transaction.
    """
    try:
        import psycopg2
    except ImportError:
        try:
            import psycopg as psycopg2
        except ImportError:
            print("[ERROR] Ni 'psycopg2' ni 'psycopg' estan instalados en este entorno.")
            print("Instala con: pip install psycopg2-binary")
            print("O usa la opcion --generate-sql para generar un script .sql ejecutable con psql.")
            sys.exit(1)

    print(f"[INFO] Conectando a PostgreSQL: {user}@{host}:{port}/{dbname}...")
    conn = psycopg2.connect(host=host, port=port, dbname=dbname, user=user, password=password)
    cur = conn.cursor()

    try:
        cur.execute("SELECT payload FROM lms_content_catalog WHERE id = 'default'")
        row = cur.fetchone()
        if not row or not row[0]:
            print("[ERROR] No se encontro catalogo 'default' en lms_content_catalog.")
            return

        raw_payload = row[0]
        catalog_data = json.loads(raw_payload) if isinstance(raw_payload, str) else raw_payload

        stats = {
            'mcqs': 0,
            'exam_questions': 0,
            'old_dist': Counter(),
            'new_dist': Counter()
        }

        process_course_object(catalog_data, balanced=balanced, stats=stats)
        print_distribution_report(stats)

        if dry_run:
            print("[DRY-RUN] Modo de prueba activo. Ningun cambio fue guardado en la base de datos.")
            return

        # Commit update to lms_content_catalog
        new_payload_json = json.dumps(catalog_data, ensure_ascii=False)
        cur.execute(
            "UPDATE lms_content_catalog SET payload = %s, updated_at = NOW() WHERE id = 'default'",
            (new_payload_json,)
        )

        # Update content_items table
        updated_items = 0
        courses = catalog_data if isinstance(catalog_data, list) else [catalog_data]
        for course in courses:
            for cls in course.get('classes', []):
                for act in cls.get('activities', []):
                    act_id = act.get('id')
                    act_type = act.get('type')
                    if act_id and act_type == 'mcq' and act.get('options'):
                        extra_update = json.dumps({
                            'options': act.get('options', []),
                            'correctIndexes': act.get('correctIndexes', [0]),
                            'optionExplanations': act.get('optionExplanations', [])
                        }, ensure_ascii=False)
                        cur.execute(
                            "UPDATE content_items SET extra = extra || %s::jsonb, updated_at = NOW() WHERE id = %s",
                            (extra_update, act_id)
                        )
                        updated_items += 1
                    elif act_id and act_type == 'exam' and act.get('examQuestions'):
                        extra_data = {'examQuestions': act.get('examQuestions', [])}
                        if 'examMode' in act:
                            extra_data['examMode'] = act['examMode']
                        extra_update = json.dumps(extra_data, ensure_ascii=False)
                        cur.execute(
                            "UPDATE content_items SET extra = extra || %s::jsonb, updated_at = NOW() WHERE id = %s",
                            (extra_update, act_id)
                        )
                        updated_items += 1

        conn.commit()
        print(f"[OK] Base de datos actualizada con exito en lms_content_catalog y {updated_items} content_items.")
        print("[INFO] Recuerda reiniciar el servicio API o llamar a /api/admin/content/catalog/sync si es necesario.")

    except Exception as e:
        conn.rollback()
        print(f"[ERROR] Fallo en la transaccion de base de datos: {e}")
        raise
    finally:
        cur.close()
        conn.close()

def main():
    parser = argparse.ArgumentParser(
        description="Randomiza las opciones de preguntas MCQ y examenes en Koko LMS para eliminar sesgo de respuesta 'A'."
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--dir", help="Directorio con archivos de cursos en JSON (ej: courses/so/json-ready-courses)")
    group.add_argument("--file", help="Ruta a un archivo de curso JSON especifico")
    group.add_argument("--db", action="store_true", help="Actualizar directamente la base de datos PostgreSQL")
    group.add_argument("--generate-sql", metavar="OUTFILE", help="Generar un archivo .sql con las sentencias UPDATE de migracion")

    # Options
    parser.add_argument("--dry-run", action="store_true", help="Ejecuta la simulacion y muestra reporte sin guardar cambios")
    parser.add_argument("--no-backup", action="store_true", help="Desactiva la creacion de copias de seguridad .bak")
    parser.add_argument("--pure-random", action="store_true", help="Usa aleatoriedad pura en vez de distribucion balanceada 25/25/25/25")
    parser.add_argument("--seed", type=int, default=None, help="Semilla fija para reproducibilidad")

    # Database connection parameters
    parser.add_argument("--host", default=os.getenv("DB_HOST", "localhost"), help="Host de PostgreSQL (def: localhost)")
    parser.add_argument("--port", type=int, default=int(os.getenv("DB_PORT", "5432")), help="Puerto de PostgreSQL (def: 5432)")
    parser.add_argument("--dbname", default=os.getenv("DB_NAME", "koko"), help="Nombre de la base de datos (def: koko)")
    parser.add_argument("--user", default=os.getenv("DB_USER", "koko"), help="Usuario de PostgreSQL (def: koko)")
    parser.add_argument("--password", default=os.getenv("DB_PASSWORD", "koko"), help="Password de PostgreSQL (def: koko)")

    # SQL generator options
    parser.add_argument("--source", default="courses/so/json-ready-courses", help="Directorio o archivo fuente para generar el SQL (def: courses/so/json-ready-courses)")
    parser.add_argument("--apply-json", action="store_true", help="Al generar SQL con --generate-sql, aplica los cambios tambien en los archivos JSON origen")

    args = parser.parse_args()

    if args.seed is not None:
        random.seed(args.seed)

    balanced = not args.pure_random
    backup = not args.no_backup

    if args.file:
        process_file(args.file, balanced=balanced, dry_run=args.dry_run, backup=backup)
    elif args.dir:
        process_directory(args.dir, balanced=balanced, dry_run=args.dry_run, backup=backup)
    elif args.generate_sql:
        generate_sql_migration(args.source, args.generate_sql, balanced=balanced, apply_json=args.apply_json)
    elif args.db:
        process_database(
            host=args.host,
            port=args.port,
            dbname=args.dbname,
            user=args.user,
            password=args.password,
            balanced=balanced,
            dry_run=args.dry_run
        )

if __name__ == "__main__":
    main()
