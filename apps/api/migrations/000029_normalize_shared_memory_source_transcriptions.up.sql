-- Corrections derived from private source statements; source scans are never
-- stored or exposed by the application.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE WHEN item->>'id' = 'code_analyzer' THEN jsonb_set(
            jsonb_set(
                jsonb_set(item, '{topic}', '"threads"'::jsonb),
                '{starter_code}', to_jsonb($starter$
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

#define BUFFER_LINES 3
#define BUFFER_BYTES 256

typedef struct {
    char lines[BUFFER_LINES][BUFFER_BYTES];
    int line_count, eof, code_lines, keywords, comments;
    pthread_mutex_t lock;
} SharedState;

// TODO: el hilo cargador lee un archivo por bloques de tres líneas.
// TODO: crear tres hilos para líneas, palabras clave y comentarios.
// TODO: proteger buffer y contadores compartidos con lock.
int main(int argc, char **argv) {
    if (argc != 2) return 1;
    return 0;
}
$starter$::text)),
            '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra -pthread /tmp/main.c -o /tmp/main
grep -Eq 'pthread_create[[:space:]]*\(' /tmp/main.c || { echo "Se requieren tres hilos analizadores."; exit 1; }
grep -Eq 'pthread_mutex_(lock|unlock|init)' /tmp/main.c || { echo "Se requiere sincronización mediante mutex."; exit 1; }
printf 'int main(void) {\n// comentario\nreturn 0;\n}\n' > /tmp/code.c
timeout 5s /tmp/main /tmp/code.c > /tmp/out.txt
echo "Validación aprobada."
$validator$::text))
        ELSE item END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';

UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE WHEN item->>'id' = 'gates' THEN jsonb_set(
            jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Sistema de administración de cinco compuertas

Implemente un servidor que administre cinco compuertas con cinco procesos hijos persistentes, uno por compuerta. El servidor recibe solicitudes con:

```c
struct msg { int COM; int OP; int Time; };
```

`COM` identifica la compuerta; `OP` es cerrar = 0 o abrir = 1; y `Time` indica inmediato = 0, espera corta = 1 o espera larga = 2, equivalentes a 0, 5 y 10 segundos. El padre entrega la solicitud al hijo correspondiente mediante memoria compartida. El hijo imprime la operación, espera con `usleep()` si corresponde, cambia el estado y confirma el resultado.

Los cinco hijos se crean una sola vez y permanecen durante toda la ejecución.
$prompt$::text)),
            '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren cinco hijos persistentes."; exit 1; }
echo "Validación estructural aprobada."
$validator$::text))
        ELSE item END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';

-- These two folders duplicate source statements that are already represented by
-- their correct thread-based partials. Keep one faithful partial per statement.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(item ORDER BY ordinal)
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
    WHERE item->>'id' NOT IN ('box_blur_shared_memory', 'code_analyzer')
)
WHERE id = 'default';

DELETE FROM lms_lab_unlocks WHERE challenge_id IN ('box_blur_shared_memory', 'code_analyzer');

UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE
            WHEN item->>'id' = 'genetic_alg_with_signals' THEN jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Algoritmo genético con procesos, memoria compartida y señales

Evolucione un vector grande de individuos. Cada individuo tiene `double feature1`, `double feature2` y `double fitness`, con:

$$fitness(f1, f2) = \frac{1}{2}(f1 + f2)$$

Lea `N`, `K` y `Size`; cree el vector de `Size` individuos en memoria compartida y cree `N` subprocesos. En cada una de las `K` generaciones, cada hijo modifica aleatoriamente `feature1` y `feature2` solo en su segmento de igual tamaño y recalcula el fitness. Al terminar la generación, el padre ordena por burbuja, imprime los diez mejores y comienza la siguiente iteración.

Los mismos hijos permanecen durante todas las generaciones. La coordinación entre padre e hijos se realiza con `pause()` y `kill()`.
$prompt$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren subprocesos."; exit 1; }
grep -Eq '(pause|kill)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere coordinación con señales."; exit 1; }
echo "Validación estructural aprobada."
$validator$::text))
            WHEN item->>'id' = 'search' THEN jsonb_set(
                jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Método de búsqueda paralelo

Cuente las veces que aparece un valor en un vector de enteros leído desde un archivo. La primera línea contiene `N`; siguen `N` elementos, uno por línea. Cree dinámicamente el vector con esos datos.

Lea por teclado el número de subprocesos y el valor objetivo. Divida el vector en tantos sub-vectores iguales como subprocesos (se asume división exacta). Cada hijo busca en su parte y registra en memoria compartida el número de incidencias y las posiciones. El padre informa el total, las posiciones y el hijo que encontró cada ocurrencia.

## Requisitos

- Usar memoria compartida y ejecutar los hijos simultáneamente.
- El número de subprocesos se ingresa por teclado.
- El padre imprime toda la salida.
$prompt$::text)),
                '{starter_code}', to_jsonb($starter$
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/shm.h>
#include <sys/wait.h>

int main(int argc, char **argv) {
    if (argc != 2) return 1;
    int child_count, target;
    if (scanf("%d%d", &child_count, &target) != 2 || child_count <= 0) return 1;
    // TODO: leer el vector, reservar memoria compartida y dividir la búsqueda.
    return 0;
}
$starter$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq '(shmget|mmap)[[:space:]]*\(' /tmp/main.c || { echo "Se requiere memoria compartida."; exit 1; }
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren subprocesos."; exit 1; }
printf '12\n1\n2\n3\n2\n5\n6\n2\n8\n9\n2\n11\n12\n' > /tmp/vector.txt
printf '3\n2\n' | timeout 5s /tmp/main /tmp/vector.txt > /tmp/out.txt
grep -Eiq '(4|incid)' /tmp/out.txt || { echo "El padre no informó las incidencias."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
