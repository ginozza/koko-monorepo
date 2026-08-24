-- Correct two statements whose prior platform text contradicted the source
-- partials. The replacement is a transcription for delivery, not an image.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE item->>'id'
            WHEN 'bird_nests' THEN
                jsonb_set(
                    jsonb_set(
                        jsonb_set(item, '{title}', '"Monitoreo de nidos de aves con multiproceso y tuberías"'::jsonb),
                        '{prompt}',
                        to_jsonb($prompt$
# Monitoreo de la distribución de nidos de aves en peligro

La imagen satelital de un parque nacional se representa con una matriz leída desde un archivo: primera línea, número de filas; segunda línea, número de columnas; y las líneas restantes contienen los valores de cada fila.

Cada celda representa 0 (no hay nido), 1 (posible nido) o 2 (planta especial). Un posible nido se confirma cuando existe una planta especial en su vecindad de 3 × 3, respetando los bordes de la matriz.

Modele el sistema con **tres procesos: un padre y exactamente dos hijos**. Cada hijo busca nidos en una mitad de la imagen. Cada hijo comunica al padre las coordenadas de los nidos encontrados mediante una tubería; el padre muestra las ubicaciones recibidas.

## Requisitos

- Leer la matriz desde un archivo.
- Usar fork() y pipe() para la creación y comunicación de los procesos.
- Crear los dos hijos una única vez; deben mantenerse durante toda la ejecución.
- Los hijos deben ejecutarse en paralelo.
$prompt$::text)
                    ),
                    '{starter_code}',
                    to_jsonb($starter$
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <sys/wait.h>

int main(int argc, char **argv) {
    if (argc != 2) {
        fprintf(stderr, "Uso: %s <matriz>\n", argv[0]);
        return 1;
    }

    // TODO: leer la matriz, crear exactamente dos pipes y dos hijos.
    // TODO: cada hijo analiza una mitad de filas y reporta (fila, columna).
    // TODO: el padre recibe e imprime todos los resultados.
    return 0;
}
$starter$::text)
                )
            WHEN 'matrix_vector_pipes' THEN
                jsonb_set(
                    jsonb_set(
                        jsonb_set(
                            jsonb_set(item, '{title}', '"Parcial II - Matriz × vector con hilos"'::jsonb),
                            '{topic}', '"threads"'::jsonb
                        ),
                        '{prompt}',
                        to_jsonb($prompt$
# Parcial II - Matriz × vector

Sea A una matriz m × n y b un vector columna de n componentes. El producto A · b es un vector columna de m componentes.

Implemente esta operación usando **hilos de ejecución POSIX**. El proceso principal crea los hilos, inicializa de forma aleatoria el contenido de la matriz y el vector, y escribe los resultados.

Cada hilo debe calcular un componente del vector resultado por vez; no se deben asignar bloques fijos de filas. El programa debe permitir imprimir la tarea realizada por cada hilo.

Si el número de hilos coincide con el número de filas, un hilo calcula un componente. De lo contrario, un hilo que termina toma la siguiente fila no asignada.

## Requisitos

- Crear todos los hilos al inicio y reutilizarlos durante toda la ejecución.
- Leer por teclado el tamaño que determina la inicialización de la matriz y del vector.
- Leer por teclado el número de hilos.
- Proteger la asignación de la siguiente fila con una primitiva de sincronización.
$prompt$::text)
                    ),
                    '{starter_code}',
                    to_jsonb($starter$
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int id;
} ThreadArgs;

// TODO: matriz, vector, resultado, siguiente_fila y mutex.

void *worker(void *arg) {
    // TODO: tomar una fila disponible y calcular su producto punto.
    return NULL;
}

int main(void) {
    int size, thread_count;
    if (scanf("%d%d", &size, &thread_count) != 2 || size <= 0 || thread_count <= 0) {
        return 1;
    }

    // TODO: inicializar datos aleatorios, crear los hilos y mostrar el vector.
    return 0;
}
$starter$::text)
                )
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';

-- Its old validator tested the previous, incorrect process-and-files version.
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE
            WHEN item->>'id' = 'matrix_vector_pipes' THEN jsonb_set(item, '{validation_script}', to_jsonb($validator$
#!/bin/bash
set -eu
gcc -std=c11 -Wall -Wextra /tmp/main.c -o /tmp/main -lpthread
grep -Eq 'pthread_create[[:space:]]*\(' /tmp/main.c || { echo "Se requieren hilos POSIX."; exit 1; }
grep -Eq 'pthread_(mutex|spinlock)[[:space:]_a-zA-Z]*' /tmp/main.c || { echo "Se debe sincronizar la asignación de filas."; exit 1; }
grep -Eq 'rand[[:space:]]*\(' /tmp/main.c || { echo "La matriz y el vector deben inicializarse aleatoriamente."; exit 1; }
printf '4\n2\n' | timeout 5s /tmp/main > /tmp/out.txt
test -s /tmp/out.txt || { echo "El programa no produjo el vector resultado."; exit 1; }
echo "Validación aprobada."
$validator$::text))
            ELSE item
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
)
WHERE id = 'default';
