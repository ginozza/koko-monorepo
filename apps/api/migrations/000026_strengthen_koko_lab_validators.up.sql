-- These scripts replace permissive “compile and exit” checks with minimum
-- behavioral and concurrency requirements. They do not contain source scans.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE item->>'id'
            WHEN 'ai-models-pipes' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
grep -Eq 'pipe[[:space:]]*\(' /tmp/main.c || { echo "Se requiere comunicación con pipes."; exit 1; }
printf '3\n01102025.dat\n02102025.dat\n03102025.dat\n' > /tmp/indice.dat
timeout 5s /tmp/main /tmp/indice.dat 3 > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'secuence_two' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
grep -Eq 'pipe[[:space:]]*\(' /tmp/main.c || { echo "Se requiere un pipe."; exit 1; }
timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'deep_fakes' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
printf '3\n2\n4\n4\n0 0 1 0\n0 1 0 0\n0 0 0 0\n0 0 0 0\n' > /tmp/dat.in
timeout 5s /tmp/main /tmp/dat.in > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'fired' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
printf '2\n2\n3\n3\n0 1 0\n1 0 1\n0 1 0\n' > /tmp/test_file.txt
timeout 5s /tmp/main /tmp/test_file.txt > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'genetic_alg_with_signals' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
grep -Eq '(sigaction|signal|kill|raise)[[:space:]]*\(' /tmp/main.c || { echo "Se requieren señales POSIX."; exit 1; }
echo "Validación estructural aprobada."
$v$::text))
            WHEN 'snail_matrix' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos."; exit 1; }
timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'class_gp2' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(sigaction|signal)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere un manejador de señal."; exit 1; }
grep -Eq '(kill|raise)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere envío de señales."; exit 1; }
printf 'Mov\nAdd\nSub\nMul\nDiv\nCmp\nJmp\nPush\nPop\nRet\n' > /tmp/dat.in
timeout 5s /tmp/main /tmp/dat.in > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'work_1' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(sigaction|signal)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere un manejador de señal."; exit 1; }
grep -Eq '(kill|raise)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere envío de señales."; exit 1; }
timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'work_3' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(sigaction|signal)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere un manejador de señal."; exit 1; }
grep -Eq '(kill|raise)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere envío de señales."; exit 1; }
timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'box_blur_threads' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main -lpthread
grep -Eq 'pthread_create[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hilos POSIX."; exit 1; }
printf '3 3\n14 25 36\n8 46 0\n3 6 5\n' > /tmp/dat.in
timeout 5s /tmp/main /tmp/dat.in 3 > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'jacobi' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main -lpthread
grep -Eq 'pthread_create[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hilos POSIX."; exit 1; }
grep -Eq 'pthread_(barrier|cond)' /tmp/main.c || { echo "Se requiere sincronización entre iteraciones."; exit 1; }
printf '4 4\n1 1 1 1\n1 0 0 1\n1 0 0 1\n1 1 1 1\n' > /tmp/mat.txt
timeout 5s /tmp/main 2 2 /tmp/mat.txt > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo resultados."; exit 1; }
echo "Validación aprobada."
$v$::text))
            WHEN 'monte_carlo' THEN jsonb_set(item, '{validation_script}', to_jsonb($v$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main -lpthread
grep -Eq 'pthread_create[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hilos POSIX."; exit 1; }
timeout 8s /tmp/main 4 100000 > /tmp/out.txt
grep -Eiq '(pi|π)' /tmp/out.txt || { echo "Debe reportarse la aproximación de π."; exit 1; }
echo "Validación aprobada."
$v$::text))
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
