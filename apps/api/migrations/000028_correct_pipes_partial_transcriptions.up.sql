-- Corrections derived from the private source partials. They are accessible
-- text transcriptions; the application never stores or exposes source scans.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE item->>'id'
            WHEN 'ai-models-pipes' THEN jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Agregación paralela del uso de modelos de IA

Una empresa opera servicios de inferencia que producen archivos diarios `.dat` con registros `modelo,tokens_entrada,tokens_salida`. El archivo `indice.dat` contiene el número de archivos y, después, los nombres de los `.dat` disponibles.

Para un modelo indicado, calcule los tokens de entrada, salida y total acumulados. El padre lee el índice, reparte equitativamente los **nombres de archivo** entre un número variable de hijos y les comunica el modelo y su asignación mediante pipes. Cada hijo procesa solo sus archivos, devuelve sus dos acumulados y el padre totaliza e imprime.

## Requisitos

- Usar multiprocesos y pipes.
- Crear padre e hijos antes de iniciar la comunicación.
- Los hijos se ejecutan simultánea y asíncronamente.
$prompt$::text)),
                '{starter_code}', to_jsonb($starter$
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

typedef struct { long input; long output; } Totals;

int main(int argc, char **argv) {
    if (argc != 4) {
        fprintf(stderr, "Uso: %s <indice.dat> <modelo> <hijos>\\n", argv[0]);
        return 1;
    }
    // TODO: leer el índice, crear pipes y todos los hijos.
    // TODO: repartir nombres de .dat y el modelo entre los hijos.
    // TODO: devolver Totals al padre, totalizar e imprimir.
    return 0;
}
$starter$::text))
            WHEN 'blum_blum' THEN jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Blum Blum Shub Random Number Generator

El generador BBS parte de una semilla `x0` y genera

$$x_{i+1} = x_i^2 \pmod M$$

donde `M = p × q`, con `p` y `q` primos congruentes con 3 módulo 4.

Implemente un programa Unix que genere en paralelo los primeros `n` números BBS mediante `fork()`. La invocación es `./bbs seed p q n k`; `k` es el número de hijos y `n` es divisible por `k`, por lo que cada hijo genera `l = n/k` números. Los hijos deben ejecutarse de forma paralela y simultánea. La evaluación se centra en la estructura y escritura del código, no en una secuencia particular de salida.
$prompt$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren procesos hijos con fork()."; exit 1; }
grep -Eq '%[[:space:]]*[Mm]' /tmp/main.c || { echo "Debe aplicarse el módulo M de BBS."; exit 1; }
timeout 5s /tmp/main 3 11 19 12 3 > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo la secuencia BBS."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            WHEN 'matrix_mult' THEN jsonb_set(
                jsonb_set(
                jsonb_set(
                    jsonb_set(item, '{title}', '"Multiplicación de matrices con tres hijos"'::jsonb),
                    '{prompt}', to_jsonb($prompt$
# Multiplicación de matrices con tres hijos

Sean `A` y `B` matrices globales. Si `A` tiene `af` filas y `ac` columnas, y `B` tiene `ac` filas y `bc` columnas, almacene en la matriz global `C` el producto `C = A × B`:

$$c_{ij} = \sum_{k=0}^{ac-1} a_{ik}b_{kj}$$

El padre crea **exactamente tres hijos** de forma simultánea y se comunica con ellos por pipes. El hijo 1 calcula únicamente las posiciones bajo la diagonal principal; el hijo 2, las posiciones sobre ella; y el hijo 3, la diagonal. Cada hijo devuelve al padre triples `(fila, columna, valor)`. El padre completa e imprime `C`.
$prompt$::text)),
                    '{starter_code}', to_jsonb($starter$
#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

typedef struct { int row; int column; double value; } MatrixEntry;
// TODO: declarar A, B, C, af, ac y bc como datos globales.

int main(void) {
    int pipes[3][2];
    // TODO: inicializar matrices, crear tres pipes y exactamente tres hijos.
    // TODO: cada hijo envía MatrixEntry de su región; el padre reconstruye C.
    return 0;
}
$starter$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren tres hijos."; exit 1; }
grep -Eq 'pipe[[:space:]]*\(' /tmp/main.c || { echo "Se requieren pipes."; exit 1; }
grep -Eiq '(row|fila).*(column|columna)|(column|columna).*(row|fila)' /tmp/main.c || { echo "Cada resultado debe conservar fila y columna."; exit 1; }
timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El padre debe imprimir la matriz resultado."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            WHEN 'ring_pipes' THEN jsonb_set(
                jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Anillos de tubos

Escriba un programa que, dado un número `N` de hijos, comunique un mensaje desde el padre. El mensaje viaja por todos los hijos, uno a uno, y retorna al padre mediante un conjunto de pipes conectado en anillo.

## Requisitos

- Leer por teclado el número de hijos `N`.
- Crear todos los hijos antes de iniciar la comunicación.
- Leer por teclado, después de crearlos, un mensaje sin espacios.
- Mostrar en cada nodo su PID y el mensaje recibido.
$prompt$::text)),
                '{starter_code}', to_jsonb($starter$
#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int child_count;
    if (scanf("%d", &child_count) != 1 || child_count <= 0) return 1;
    // TODO: crear pipes e hijos antes de leer el mensaje.
    // TODO: recorrer el anillo y mostrar cada PID.
    return 0;
}
$starter$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hijos."; exit 1; }
grep -Eq 'pipe[[:space:]]*\(' /tmp/main.c || { echo "Se requieren pipes."; exit 1; }
printf '3\nhola_mundo\n' | timeout 5s /tmp/main > /tmp/out.txt
grep -q 'hola_mundo' /tmp/out.txt || { echo "El mensaje no recorrió el anillo."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            WHEN 'brotherhood_of_pipes' THEN jsonb_set(
                jsonb_set(
                jsonb_set(item, '{prompt}', to_jsonb($prompt$
# Comunicación entre hermanos con pipes

Escriba un programa que, dado un número `N` de hijos, comunique un mensaje desde el primer hijo. El mensaje debe viajar por todos los hermanos hasta llegar al último mediante un conjunto de pipes.

## Requisitos

- Leer por teclado el número de hijos `N`.
- Crear los `N` hijos antes de iniciar la comunicación.
- El primer hijo lee por teclado un mensaje sin espacios y lo transmite a sus hermanos.
- Los hijos deben funcionar simultáneamente.
- Cada hijo imprime su PID y el mensaje que recibe o reenvía.
$prompt$::text)),
                '{starter_code}', to_jsonb($starter$
#include <stdio.h>
#include <unistd.h>
#include <sys/wait.h>

int main(void) {
    int child_count;
    if (scanf("%d", &child_count) != 1 || child_count <= 0) return 1;
    // TODO: crear pipes e hijos; el primero inicia el mensaje.
    return 0;
}
$starter$::text)),
                '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main
grep -Eq 'fork[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hijos."; exit 1; }
grep -Eq 'pipe[[:space:]]*\(' /tmp/main.c || { echo "Se requieren pipes."; exit 1; }
printf '3\nmensaje\n' | timeout 5s /tmp/main > /tmp/out.txt
grep -q 'mensaje' /tmp/out.txt || { echo "El mensaje no alcanzó a los hermanos."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
