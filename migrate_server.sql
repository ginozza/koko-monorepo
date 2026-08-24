-- Wipe all users
TRUNCATE users CASCADE;

-- Insert Courses Catalog
INSERT INTO lms_content_catalog (id, payload, created_at, updated_at) 
VALUES ('default', '
', NOW(), NOW()) 
ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW();

-- Insert Lab Catalog
INSERT INTO lms_lab_catalog (id, payload) 
VALUES ('default', '[
  {
    "id": "lab-ipc-01",
    "title": "Sincronización de Cajeros",
    "topic": "Memoria Compartida y Semáforos",
    "difficulty": "Hard",
    "prompt": "Simule un sistema bancario donde M sucursales (procesos) actualizan concurrentemente el saldo de N cuentas (almacenadas en un segmento de memoria compartida). Utilice semáforos POSIX para evitar condiciones de carrera. El programa debe crear la memoria compartida, inicializar los semáforos y lanzar los procesos hijos. Al finalizar las transacciones, el proceso padre debe imprimir los saldos finales y liberar los recursos.",
    "starter_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <sys/mman.h>\n#include <semaphore.h>\n#include <unistd.h>\n\nint main() {\n    // TODO: Implementar creacion de memoria compartida, semaforos y procesos\n    return 0;\n}",
    "solution_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <sys/mman.h>\n#include <semaphore.h>\n#include <unistd.h>\n#include <sys/wait.h>\n\n#define N 10\n#define M 3\n\nint main() {\n    int *cuentas = mmap(NULL, N * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);\n    sem_t *sems = mmap(NULL, N * sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);\n    for(int i=0; i<N; i++) sem_init(&sems[i], 1, 1);\n\n    for(int i=0; i<M; i++) {\n        if(fork() == 0) {\n            for(int j=0; j<100; j++) {\n                int c = rand() % N;\n                sem_wait(&sems[c]);\n                cuentas[c] += 100;\n                sem_post(&sems[c]);\n            }\n            exit(0);\n        }\n    }\n    for(int i=0; i<M; i++) wait(NULL);\n    for(int i=0; i<N; i++) {\n        printf(\"Cuenta %d: %d\\n\", i, cuentas[i]);\n        sem_destroy(&sems[i]);\n    }\n    munmap(cuentas, N*sizeof(int));\n    munmap(sems, N*sizeof(sem_t));\n    return 0;\n}"
  },
  {
    "id": "lab-ipc-02",
    "title": "Anillo de Token con Pipes",
    "topic": "Pipes y Creación de Procesos",
    "difficulty": "Extreme",
    "prompt": "Cree un anillo de N procesos conectados mediante pipes unidireccionales (el proceso i escribe al i+1, y el último al 0). El proceso 0 genera un ''token'' entero con valor 0 y lo envía por su pipe. Cada proceso que lo recibe lo incrementa en 1 y lo reenvía. Cuando el token llega a un valor máximo MAX_VUELTAS * N, el proceso que lo tiene imprime un mensaje, envía SIGTERM a todo su grupo de procesos y finaliza.",
    "starter_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n\nint main(int argc, char *argv[]) {\n    // TODO: Implementar el anillo de pipes\n    return 0;\n}",
    "solution_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <unistd.h>\n#include <signal.h>\n\nint main(int argc, char *argv[]) {\n    int N = 5; int MAX = 50;\n    int pipes[N][2];\n    for(int i=0; i<N; i++) pipe(pipes[i]);\n    \n    for(int i=0; i<N; i++) {\n        if(fork() == 0) {\n            int next = (i + 1) % N;\n            for(int j=0; j<N; j++) {\n                if(j != i) close(pipes[j][0]);\n                if(j != next) close(pipes[j][1]);\n            }\n            int token;\n            if(i == 0) {\n                token = 0; \n                write(pipes[next][1], &token, sizeof(int));\n            }\n            while(read(pipes[i][0], &token, sizeof(int)) > 0) {\n                token++;\n                if(token >= MAX) {\n                    printf(\"Proceso %d alcanzó maximo: %d\\n\", i, token);\n                    kill(0, SIGTERM);\n                }\n                write(pipes[next][1], &token, sizeof(int));\n            }\n            exit(0);\n        }\n    }\n    while(1) pause();\n    return 0;\n}"
  },
  {
    "id": "lab-ipc-03",
    "title": "Pipeline de Comandos Dinámico",
    "topic": "Pipes, dup2 y exec",
    "difficulty": "Hard",
    "prompt": "Escriba un programa en C que simule el comportamiento de la shell para el comando ''ls -l | grep txt | wc -l''. Su programa debe crear los procesos hijos necesarios, enlazar sus entradas y salidas estándar utilizando pipes y dup2, y ejecutar los comandos correspondientes usando execvp.",
    "starter_code": "#include <stdio.h>\n#include <unistd.h>\n\nint main() {\n    // TODO: Configurar pipes y forks para ls -l | grep txt | wc -l\n    return 0;\n}",
    "solution_code": "#include <stdio.h>\n#include <unistd.h>\n#include <stdlib.h>\n#include <sys/wait.h>\n\nint main() {\n    int p1[2], p2[2];\n    pipe(p1); pipe(p2);\n    \n    if(fork() == 0) {\n        close(p1[0]); close(p2[0]); close(p2[1]);\n        dup2(p1[1], STDOUT_FILENO);\n        close(p1[1]);\n        execlp(\"ls\", \"ls\", \"-l\", NULL);\n        exit(1);\n    }\n    if(fork() == 0) {\n        close(p1[1]); close(p2[0]);\n        dup2(p1[0], STDIN_FILENO);\n        dup2(p2[1], STDOUT_FILENO);\n        close(p1[0]); close(p2[1]);\n        execlp(\"grep\", \"grep\", \"txt\", NULL);\n        exit(1);\n    }\n    if(fork() == 0) {\n        close(p1[0]); close(p1[1]); close(p2[1]);\n        dup2(p2[0], STDIN_FILENO);\n        close(p2[0]);\n        execlp(\"wc\", \"wc\", \"-l\", NULL);\n        exit(1);\n    }\n    close(p1[0]); close(p1[1]); close(p2[0]); close(p2[1]);\n    wait(NULL); wait(NULL); wait(NULL);\n    return 0;\n}"
  },
  {
    "id": "lab-ipc-04",
    "title": "Ping-Pong con Señales POSIX",
    "topic": "Señales y Sincronización",
    "difficulty": "Hard",
    "prompt": "Implemente un programa donde dos procesos (padre e hijo) juegan al ping-pong utilizando las señales SIGUSR1 y SIGUSR2. El padre inicia enviando SIGUSR1. Cuando el hijo recibe SIGUSR1, imprime ''Ping'' y envía SIGUSR2 al padre. Cuando el padre recibe SIGUSR2, imprime ''Pong'' y envía SIGUSR1. Esto se repite N veces. Utilice sigaction y sigsuspend para evitar condiciones de carrera (señales perdidas).",
    "starter_code": "#include <stdio.h>\n#include <signal.h>\n#include <unistd.h>\n\nint main() {\n    // TODO: Implementar juego usando señales\n    return 0;\n}",
    "solution_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <signal.h>\n#include <unistd.h>\n\nvolatile sig_atomic_t flag = 0;\nvoid handler(int sig) { flag = 1; }\n\nint main() {\n    int N = 5;\n    struct sigaction sa;\n    sa.sa_handler = handler; sigemptyset(&sa.sa_mask); sa.sa_flags = 0;\n    sigaction(SIGUSR1, &sa, NULL); sigaction(SIGUSR2, &sa, NULL);\n    \n    sigset_t mask, oldmask;\n    sigemptyset(&mask); sigaddset(&mask, SIGUSR1); sigaddset(&mask, SIGUSR2);\n    sigprocmask(SIG_BLOCK, &mask, &oldmask);\n\n    pid_t pid = fork();\n    if (pid == 0) {\n        for(int i=0; i<N; i++) {\n            while(!flag) sigsuspend(&oldmask);\n            flag = 0;\n            printf(\"Ping\\n\");\n            kill(getppid(), SIGUSR2);\n        }\n        exit(0);\n    } else {\n        for(int i=0; i<N; i++) {\n            kill(pid, SIGUSR1);\n            while(!flag) sigsuspend(&oldmask);\n            flag = 0;\n            printf(\"Pong\\n\");\n        }\n        wait(NULL);\n    }\n    return 0;\n}"
  },
  {
    "id": "lab-ipc-05",
    "title": "Productor-Consumidor con Múltiples Procesos",
    "topic": "Memoria Compartida y Semáforos Anónimos",
    "difficulty": "Extreme",
    "prompt": "Desarrolle un buffer circular de N posiciones en memoria compartida que sea accedido por P productores y C consumidores (distintos procesos). Los productores insertan números aleatorios y los consumidores los leen. Utilice tres semáforos POSIX anónimos alojados en la memoria compartida (mutex, empty, full) para asegurar la sincronización correcta.",
    "starter_code": "#include <stdio.h>\n#include <sys/mman.h>\n#include <semaphore.h>\n\nint main() {\n    // TODO: Implementar buffer circular y procesos P/C\n    return 0;\n}",
    "solution_code": "#include <stdio.h>\n#include <stdlib.h>\n#include <sys/mman.h>\n#include <semaphore.h>\n#include <unistd.h>\n#include <sys/wait.h>\n\n#define SIZE 5\n\ntypedef struct {\n    int buffer[SIZE];\n    int in, out;\n    sem_t mutex, full, empty;\n} SharedData;\n\nint main() {\n    SharedData *data = mmap(NULL, sizeof(SharedData), PROT_READ|PROT_WRITE, MAP_SHARED|MAP_ANONYMOUS, -1, 0);\n    data->in = 0; data->out = 0;\n    sem_init(&data->mutex, 1, 1);\n    sem_init(&data->full, 1, 0);\n    sem_init(&data->empty, 1, SIZE);\n\n    if(fork() == 0) {\n        for(int i=0; i<10; i++) {\n            sem_wait(&data->empty);\n            sem_wait(&data->mutex);\n            data->buffer[data->in] = i;\n            data->in = (data->in + 1) % SIZE;\n            sem_post(&data->mutex);\n            sem_post(&data->full);\n        }\n        exit(0);\n    }\n    if(fork() == 0) {\n        for(int i=0; i<10; i++) {\n            sem_wait(&data->full);\n            sem_wait(&data->mutex);\n            int val = data->buffer[data->out];\n            data->out = (data->out + 1) % SIZE;\n            sem_post(&data->mutex);\n            sem_post(&data->empty);\n            printf(\"Consumido: %d\\n\", val);\n        }\n        exit(0);\n    }\n    wait(NULL); wait(NULL);\n    return 0;\n}"
  },
  {
    "id": "lab-thread-01",
    "title": "Lectores y Escritores (Prioridad Escritor)",
    "topic": "Hilos y Mutex",
    "difficulty": "Hard",
    "prompt": "Implemente el problema clásico de lectores y escritores utilizando Pthreads, pero asegurando que los escritores tengan prioridad. Si un escritor está esperando, ningún nuevo lector puede adquirir el recurso. Utilice mutexes y variables de condición apropiadas.",
    "starter_code": "#include <pthread.h>\n#include <stdio.h>\n\nvoid* reader(void* arg) { /* TODO */ }\nvoid* writer(void* arg) { /* TODO */ }\n\nint main() { return 0; }",
    "solution_code": "#include <pthread.h>\n#include <stdio.h>\n#include <unistd.h>\n\nint readers = 0, writers = 0, writers_waiting = 0;\npthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t can_read = PTHREAD_COND_INITIALIZER;\npthread_cond_t can_write = PTHREAD_COND_INITIALIZER;\n\nvoid begin_read() {\n    pthread_mutex_lock(&mutex);\n    while(writers > 0 || writers_waiting > 0) pthread_cond_wait(&can_read, &mutex);\n    readers++;\n    pthread_mutex_unlock(&mutex);\n}\nvoid end_read() {\n    pthread_mutex_lock(&mutex);\n    readers--;\n    if(readers == 0) pthread_cond_signal(&can_write);\n    pthread_mutex_unlock(&mutex);\n}\nvoid begin_write() {\n    pthread_mutex_lock(&mutex);\n    writers_waiting++;\n    while(readers > 0 || writers > 0) pthread_cond_wait(&can_write, &mutex);\n    writers_waiting--;\n    writers++;\n    pthread_mutex_unlock(&mutex);\n}\nvoid end_write() {\n    pthread_mutex_lock(&mutex);\n    writers--;\n    if(writers_waiting > 0) pthread_cond_signal(&can_write);\n    else pthread_cond_broadcast(&can_read);\n    pthread_mutex_unlock(&mutex);\n}\n// main con hilos omitido por brevedad..."
  },
  {
    "id": "lab-thread-02",
    "title": "Montaña Rusa de Sincronización",
    "topic": "Sincronización Avanzada con Hilos",
    "difficulty": "Extreme",
    "prompt": "Simule el abordaje de una montaña rusa. Hay N pasajeros y un carrito con capacidad C (C < N). El carrito solo arranca cuando está completamente lleno. Los pasajeros abordan (board()), y cuando se llena, el carrito hace un recorrido (runRide()). Al terminar, los pasajeros desembarcan (unboard()) de manera segura antes de que nuevos pasajeros puedan abordar. Use variables de condición de pthreads.",
    "starter_code": "#include <pthread.h>\n\n// TODO: Variables de sincronizacion\n\nvoid* passenger(void* arg) {}\nvoid* car(void* arg) {}\n\nint main() { return 0; }",
    "solution_code": "#include <pthread.h>\n#include <stdio.h>\n\n#define C 4\nint boarded = 0, unboarded = 0;\npthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t cond_board = PTHREAD_COND_INITIALIZER;\npthread_cond_t cond_run = PTHREAD_COND_INITIALIZER;\npthread_cond_t cond_unboard = PTHREAD_COND_INITIALIZER;\n\nvoid* passenger(void* arg) {\n    pthread_mutex_lock(&m);\n    boarded++;\n    if(boarded == C) pthread_cond_signal(&cond_run);\n    pthread_cond_wait(&cond_unboard, &m);\n    unboarded++;\n    if(unboarded == C) pthread_cond_signal(&cond_board);\n    pthread_mutex_unlock(&m);\n    return NULL;\n}\nvoid* car(void* arg) {\n    while(1) {\n        pthread_mutex_lock(&m);\n        while(boarded < C) pthread_cond_wait(&cond_run, &m);\n        printf(\"Carrito corriendo...\\n\");\n        boarded = 0;\n        pthread_cond_broadcast(&cond_unboard);\n        while(unboarded < C) pthread_cond_wait(&cond_board, &m);\n        unboarded = 0;\n        pthread_mutex_unlock(&m);\n    }\n    return NULL;\n}\n// main omitido..."
  },
  {
    "id": "lab-thread-03",
    "title": "Barrera Reutilizable",
    "topic": "Variables de Condición y Mutex",
    "difficulty": "Hard",
    "prompt": "Desarrolle una barrera de sincronización reusable para N hilos empleando pthread_cond y pthread_mutex. Ningún hilo debe pasar la barrera hasta que los N hilos la hayan alcanzado. Al pasarla, todos los hilos pueden invocar nuevamente a la barrera en un ciclo sin provocar deadlocks (condiciones de carrera en reinicio).",
    "starter_code": "#include <pthread.h>\n\nvoid barrier_wait();\n\nint main() { return 0; }",
    "solution_code": "#include <pthread.h>\n\nint N = 5, count = 0, generation = 0;\npthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t cond = PTHREAD_COND_INITIALIZER;\n\nvoid barrier_wait() {\n    pthread_mutex_lock(&mutex);\n    int my_gen = generation;\n    count++;\n    if (count == N) {\n        generation++;\n        count = 0;\n        pthread_cond_broadcast(&cond);\n    } else {\n        while (my_gen == generation) {\n            pthread_cond_wait(&cond, &mutex);\n        }\n    }\n    pthread_mutex_unlock(&mutex);\n}"
  },
  {
    "id": "lab-thread-04",
    "title": "Filósofos Comensales (Sin Deadlock)",
    "topic": "Sincronización y Deadlocks",
    "difficulty": "Hard",
    "prompt": "Resuelva el problema de los N filósofos comensales utilizando pthread_mutex. Asegúrese estrictamente de que no ocurra un deadlock. Para lograrlo, obligue a que los filósofos recojan primero el tenedor con menor índice numérico, y luego el de mayor índice, rompiendo la dependencia circular. Su código debe implementar un modelo completo con inicialización dinámica de arreglos.",
    "starter_code": "#include <pthread.h>\n\nvoid* filosofo(void* id);\n\nint main() { return 0; }",
    "solution_code": "#include <pthread.h>\n#include <stdio.h>\n#include <unistd.h>\n\n#define N 5\npthread_mutex_t tenedores[N];\n\nvoid* filosofo(void* arg) {\n    int id = *(int*)arg;\n    int left = id;\n    int right = (id + 1) % N;\n    int first = (left < right) ? left : right;\n    int second = (left < right) ? right : left;\n    \n    while(1) {\n        pthread_mutex_lock(&tenedores[first]);\n        pthread_mutex_lock(&tenedores[second]);\n        printf(\"Filosofo %d comiendo\\n\", id);\n        pthread_mutex_unlock(&tenedores[second]);\n        pthread_mutex_unlock(&tenedores[first]);\n        break; \n    }\n    return NULL;\n}\nint main() {\n    pthread_t hilos[N];\n    int ids[N];\n    for(int i=0; i<N; i++) pthread_mutex_init(&tenedores[i], NULL);\n    for(int i=0; i<N; i++) { ids[i]=i; pthread_create(&hilos[i], NULL, filosofo, &ids[i]); }\n    for(int i=0; i<N; i++) pthread_join(hilos[i], NULL);\n    return 0;\n}"
  },
  {
    "id": "lab-thread-05",
    "title": "Despachador Threadpool Simulado",
    "topic": "Patrones de Hilos Concurrentes",
    "difficulty": "Extreme",
    "prompt": "Implemente un Thread Pool con N workers y una cola de trabajos limitada a tamaño MAX_JOBS. El hilo principal enviará M tareas a la cola usando pthreads y variables de condición. Los workers retirarán los trabajos y los ejecutarán. El programa debe asegurar el cierre seguro del pool al terminar todos los trabajos.",
    "starter_code": "#include <pthread.h>\n\ntypedef struct { int id; } Task;\n\nint main() { return 0; }",
    "solution_code": "#include <pthread.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define N 4\n#define MAX_JOBS 10\n\ntypedef struct { int id; } Task;\nTask queue[MAX_JOBS];\nint count = 0, head = 0, tail = 0;\nint done = 0;\n\npthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;\npthread_cond_t not_empty = PTHREAD_COND_INITIALIZER;\npthread_cond_t not_full = PTHREAD_COND_INITIALIZER;\n\nvoid* worker(void* arg) {\n    while(1) {\n        pthread_mutex_lock(&lock);\n        while(count == 0 && !done) pthread_cond_wait(&not_empty, &lock);\n        if(count == 0 && done) {\n            pthread_mutex_unlock(&lock);\n            break;\n        }\n        Task t = queue[head];\n        head = (head + 1) % MAX_JOBS;\n        count--;\n        pthread_cond_signal(&not_full);\n        pthread_mutex_unlock(&lock);\n        printf(\"Procesando %d\\n\", t.id);\n    }\n    return NULL;\n}\n\nint main() {\n    pthread_t workers[N];\n    for(int i=0; i<N; i++) pthread_create(&workers[i], NULL, worker, NULL);\n    \n    for(int i=0; i<20; i++) {\n        pthread_mutex_lock(&lock);\n        while(count == MAX_JOBS) pthread_cond_wait(&not_full, &lock);\n        queue[tail].id = i;\n        tail = (tail + 1) % MAX_JOBS;\n        count++;\n        pthread_cond_signal(&not_empty);\n        pthread_mutex_unlock(&lock);\n    }\n    pthread_mutex_lock(&lock);\n    done = 1;\n    pthread_cond_broadcast(&not_empty);\n    pthread_mutex_unlock(&lock);\n    for(int i=0; i<N; i++) pthread_join(workers[i], NULL);\n    return 0;\n}"
  }
]
') 
ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload;
