-- Input fixtures are deliberately public learning material. Validation scripts
-- and hidden checks remain server-side and are never returned to the browser.
WITH fixtures(challenge_id, input_files) AS (
    VALUES
        ('ADN_threads', jsonb_build_array(jsonb_build_object(
            'name', 'input.txt', 'description', 'Secuencia de ADN usada para buscar coincidencias en paralelo.',
            'content', $adn$26
ATCGTTGTACTTGTACTTGTACATCG
$adn$::text
        ))),
        ('VM', jsonb_build_array(
            jsonb_build_object('name', 'fnt.dat', 'description', 'Índice de archivos de eventos.', 'content', $fnt$3
log1.dat
log2.dat
log3.dat
$fnt$::text),
            jsonb_build_object('name', 'log1.dat', 'description', 'Registro de disponibilidad 1.', 'content', $log1$2
M;vm-001;us-east-1;FAIL;30;DOWN
T;vm-002;eu-west-2;FAIL;15;SLOW
$log1$::text),
            jsonb_build_object('name', 'log2.dat', 'description', 'Registro de disponibilidad 2.', 'content', $log2$2
N;vm-003;us-east-1;FAIL;20;DOWN
M;vm-004;sa-east-1;FAIL;40;SLOW
$log2$::text),
            jsonb_build_object('name', 'log3.dat', 'description', 'Registro de disponibilidad 3.', 'content', $log3$2
T;vm-005;eu-west-2;FAIL;45;DOWN
N;vm-006;sa-east-1;FAIL;5;SLOW
$log3$::text)
        )),
        ('ai-models-pipes', jsonb_build_array(jsonb_build_object(
            'name', 'indice.dat', 'description', 'Índice de archivos diarios que debe procesar el programa.',
            'content', $indice$3
01102025.dat
02102025.dat
03102025.dat
$indice$::text
        ))),
        ('bird_nests', jsonb_build_array(jsonb_build_object(
            'name', 'img.in', 'description', 'Matriz de observación de nidos.',
            'content', $birds$5 10
0 0 0 0 0 2 1 0 1 0
0 2 0 0 0 0 0 0 0 2
0 1 1 1 0 0 0 0 2 1
0 0 0 2 0 0 0 0 1 0
0 0 0 0 0 0 1 0 0 0
$birds$::text
        ))),
        ('box_blur_threads', jsonb_build_array(jsonb_build_object(
            'name', 'dat.in', 'description', 'Matriz inicial para las iteraciones de Box Blur.',
            'content', $blur$3 3
14 25 36
8 46 0
3 6 5
$blur$::text
        ))),
        ('class_gp1', jsonb_build_array(jsonb_build_object(
            'name', 'dat.in', 'description', 'Matriz de enteros para separar y enviar filas.',
            'content', $gp1$2 2
1 2
3 4
$gp1$::text
        ))),
        ('class_gp2', jsonb_build_array(jsonb_build_object(
            'name', 'dat.in', 'description', 'Secuencia de instrucciones para la comunicación por señales.',
            'content', $gp2$Mov
Add
Sub
Mul
Div
Cmp
Jmp
Push
Pop
Ret
$gp2$::text
        ))),
        ('deep_fakes', jsonb_build_array(jsonb_build_object(
            'name', 'dat.in', 'description', 'Rondas, hijos, dimensiones y estado inicial de la red social.',
            'content', $deepfakes$3
2
4
4
0 0 1 0
0 1 0 0
0 0 0 0
0 0 0 0
$deepfakes$::text
        ))),
        ('embedded_systems', jsonb_build_array(jsonb_build_object(
            'name', 'test.txt', 'description', 'Código fuente de ejemplo para el analizador concurrente.',
            'content', $embedded$void main() {
    // This is a comment
    int x = 0; // x is 0
}
$embedded$::text
        ))),
        ('fired', jsonb_build_array(jsonb_build_object(
            'name', 'test_file.txt', 'description', 'Rondas, hijos y mapa inicial de incendio.',
            'content', $fired$2
2
3
3
0 1 0
1 0 1
0 1 0
$fired$::text
        ))),
        ('jacobi', jsonb_build_array(jsonb_build_object(
            'name', 'mat.txt', 'description', 'Matriz de frontera para la relajación de Jacobi.',
            'content', $jacobi$4 4
1 1 1 1
1 0 0 1
1 0 0 1
1 1 1 1
$jacobi$::text
        ))),
        ('jump_and_vowels', jsonb_build_array(jsonb_build_object(
            'name', 'dat.in', 'description', 'Texto de entrada para el esquema de tuberías.',
            'content', $jump$3
hola mundo
este es un archivo con tres lineas
$jump$::text
        ))),
        ('key_words', jsonb_build_array(jsonb_build_object(
            'name', 'test.c', 'description', 'Código fuente que debe analizarse.',
            'content', $keywords$int main() {
    // This is a test
    int a = 0;
    float b = 1.0;
    if (a == 0) {
        printf("Hello");
    }
    return 0;
}
$keywords$::text
        ))),
        ('norm_vector', jsonb_build_array(jsonb_build_object(
            'name', 'input.txt', 'description', 'Vector de valores reales para normalizar.',
            'content', $norm$4
2.0 4.0 6.0 8.0
$norm$::text
        ))),
        ('pollution', jsonb_build_array(jsonb_build_object(
            'name', 'test_matrix.txt', 'description', 'Matriz de concentración para la simulación urbana.',
            'content', $pollution$2 5 5
0 1 2 0 1
1 0 1 2 0
2 1 0 1 2
0 1 2 0 1
1 0 1 2 0
$pollution$::text
        ))),
        ('search', jsonb_build_array(jsonb_build_object(
            'name', 'vector.txt', 'description', 'Vector de enteros para la búsqueda paralela.',
            'content', $search$12
1
2
3
2
5
6
2
8
9
2
11
12
$search$::text
        ))),
        ('secuence_with_pipes', jsonb_build_array(jsonb_build_object(
            'name', 'input.txt', 'description', 'Palabras que se envían por la secuencia de tubos.',
            'content', $sequence$Hola
Prueba
Fin
$sequence$::text
        ))),
        ('system-v-fifos-router', jsonb_build_array(jsonb_build_object(
            'name', 'input.txt', 'description', 'Comandos que procesa el router sobre el anillo.',
            'content', $router$1
ABRIR TEST1 0
FIN
Fin
$router$::text
        ))),
        ('technical_sp_request', jsonb_build_array(jsonb_build_object(
            'name', 'text.in', 'description', 'Solicitudes de soporte que deben clasificarse.',
            'content', $support$5
REQ: Usuario no puede iniciar sesión; categoría: acceso
REQ: URGENTE; El servidor principal está en caída total
INVALID solicitud sin formato adecuado
REQ: URGENTE; El usuario reporta lentitud
REQ: URGENTE; hay bloqueo de red para todos los usuarios
$support$::text
        )))
)
UPDATE lms_lab_catalog
SET payload = (
    SELECT jsonb_agg(
        CASE
            WHEN fixtures.challenge_id IS NULL THEN item
            ELSE jsonb_set(item, '{input_files}', fixtures.input_files, true)
        END
        ORDER BY ordinal
    )
    FROM jsonb_array_elements(payload) WITH ORDINALITY AS entries(item, ordinal)
    LEFT JOIN fixtures ON fixtures.challenge_id = item->>'id'
)
WHERE id = 'default';
