import type { ReactNode } from "react";

type DiagramDefinition = {
  title: string;
  description: string;
  content: ReactNode;
};

function Arrowhead({ id }: { id: string }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
      </marker>
    </defs>
  );
}

function Node({ x, y, label, detail }: { x: number; y: number; label: string; detail?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r="26" className="fill-card stroke-current text-primary" strokeWidth="1.8" />
      <text x={x} y={y + 4} textAnchor="middle" className="fill-foreground text-[10px] font-semibold">{label}</text>
      {detail && <text x={x} y={y + 43} textAnchor="middle" className="fill-muted-foreground text-[8px]">{detail}</text>}
    </g>
  );
}

function ProcessTree() {
  const marker = "lab-tree-arrow";
  const edges = [
    [250, 66, 90, 114], [250, 66, 250, 114], [250, 66, 410, 114],
    [90, 146, 90, 194], [250, 146, 250, 194], [410, 146, 410, 194],
    [90, 226, 90, 274], [410, 226, 410, 274],
  ];
  return (
    <svg viewBox="0 0 500 325" role="img" aria-label="Árbol de procesos: a crea b, c y d; b crea e, c crea f, d crea g; e crea h y g crea i." className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      {edges.map(([x1, y1, x2, y2], index) => <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />)}
      <Node x={250} y={40} label="a" detail="raíz" />
      <Node x={90} y={120} label="b" /><Node x={250} y={120} label="c" /><Node x={410} y={120} label="d" />
      <Node x={90} y={200} label="e" /><Node x={250} y={200} label="f" /><Node x={410} y={200} label="g" />
      <Node x={90} y={280} label="h" /><Node x={410} y={280} label="i" />
    </svg>
  );
}

type TreeNode = { x: number; y: number; label: string };

function NamedTree({ nodes, edges, caption }: { nodes: TreeNode[]; edges: Array<[number, number]>; caption: string }) {
  const marker = "lab-named-tree-arrow";
  return (
    <svg viewBox="0 0 500 315" role="img" aria-label={caption} className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      {edges.map(([from, to], index) => {
        const start = nodes[from];
        const end = nodes[to];
        return <line key={index} x1={start.x} y1={start.y + 27} x2={end.x} y2={end.y - 28} stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />;
      })}
      {nodes.map((node) => <Node key={node.label + node.x + node.y} {...node} />)}
      <text x="250" y="302" textAnchor="middle" className="fill-muted-foreground text-[9px]">{caption}</text>
    </svg>
  );
}

function LinearPipeline({ labels, caption }: { labels: string[]; caption: string }) {
  const marker = "lab-line-arrow";
  const spacing = 430 / Math.max(labels.length - 1, 1);
  return (
    <svg viewBox="0 0 500 155" role="img" aria-label={caption} className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      {labels.slice(0, -1).map((_, index) => {
        const start = 35 + spacing * index;
        return <line key={index} x1={start + 27} y1="68" x2={start + spacing - 28} y2="68" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />;
      })}
      {labels.map((label, index) => <Node key={label} x={35 + spacing * index} y={68} label={label} />)}
      <text x="250" y="138" textAnchor="middle" className="fill-muted-foreground text-[9px]">{caption}</text>
    </svg>
  );
}

function FanOut({ labels, caption }: { labels: string[]; caption: string }) {
  const marker = "lab-fan-arrow";
  const positions = labels.length === 2 ? [155, 345] : [95, 250, 405];
  return (
    <svg viewBox="0 0 500 205" role="img" aria-label={caption} className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      {positions.map((x) => <line key={"out-" + x} x1="250" y1="61" x2={x} y2="130" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />)}
      {positions.map((x) => <line key={"in-" + x} x1={x} y1="157" x2="250" y2="184" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 4" markerEnd={"url(#" + marker + ")"} />)}
      <Node x={250} y={35} label="Padre" />
      {labels.map((label, index) => <Node key={label} x={positions[index]} y={145} label={label} />)}
      <text x="250" y="201" textAnchor="middle" className="fill-muted-foreground text-[9px]">{caption}</text>
    </svg>
  );
}

function Ring({ label }: { label: string }) {
  const marker = "lab-ring-arrow";
  return (
    <svg viewBox="0 0 500 235" role="img" aria-label={label} className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      <path d="M105 120 C135 40, 214 28, 250 61" fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <path d="M278 61 C330 28, 400 48, 425 120" fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <path d="M425 148 C385 210, 310 210, 275 180" fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <path d="M225 180 C175 210, 115 202, 78 148" fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <path d="M76 92 C66 64, 85 42, 110 43" fill="none" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <Node x={82} y={120} label="Padre" /><Node x={250} y={68} label="Hijo 0" />
      <Node x={418} y={120} label="Hijo 1" /><Node x={250} y={176} label="H n-1" />
      <text x="250" y="224" textAnchor="middle" className="fill-muted-foreground text-[9px]">{label}</text>
    </svg>
  );
}

function TechnicalFlow() {
  const marker = "lab-technical-arrow";
  return (
    <svg viewBox="0 0 500 155" role="img" aria-label="Flujo de solicitudes: el padre envía a validación, luego al análisis urgente y recibe la clasificación." className="h-auto w-full text-primary">
      <Arrowhead id={marker} />
      <line x1="90" y1="68" x2="182" y2="68" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <line x1="228" y1="68" x2="320" y2="68" stroke="currentColor" strokeWidth="1.5" markerEnd={"url(#" + marker + ")"} />
      <path d="M355 95 C355 138, 145 138, 145 96" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 4" markerEnd={"url(#" + marker + ")"} />
      <Node x={64} y={68} label="Padre" /><Node x={205} y={68} label="Hijo 1" detail="formato" />
      <Node x={345} y={68} label="Hijo 2" detail="urgencia" />
      <text x="250" y="151" textAnchor="middle" className="fill-muted-foreground text-[9px]">El resultado clasificado regresa al proceso padre.</text>
    </svg>
  );
}

const diagrams: Record<string, DiagramDefinition> = {
  secuence_two: {
    title: "Árbol de procesos requerido",
    description: "La relación de creación entre procesos debe seguir esta jerarquía.",
    content: <ProcessTree />,
  },
  jump_and_vowels: {
    title: "Cadena de comunicación",
    description: "El contenido avanza desde el segundo hijo, pasa por el primero y termina en el padre.",
    content: <LinearPipeline labels={["Archivo", "Hijo 2", "Hijo 1", "Padre"]} caption="Cada flecha representa una tubería de datos." />,
  },
  secuence_with_pipes: {
    title: "Secuencia de procedimientos",
    description: "Cada cadena atraviesa los hijos en orden hasta que el usuario escribe Fin.",
    content: <LinearPipeline labels={["Padre", "Hijo 2", "Hijo 3", "Hijo 4", "Hijo 5"]} caption="Una misma cadena debe pasar por todos los procesos." />,
  },
  technical_sp_request: {
    title: "Flujo de clasificación",
    description: "El padre distribuye solicitudes y solo recibe el resultado final.",
    content: <TechnicalFlow />,
  },
  bird_nests: {
    title: "División de la imagen",
    description: "El padre crea exactamente dos hijos y cada uno analiza una mitad de las filas.",
    content: <FanOut labels={["Hijo A", "Hijo B"]} caption="Los hallazgos de ambas mitades regresan al padre por tuberías." />,
  },
  key_words: {
    title: "Procesos de análisis",
    description: "Tres hijos procesan el mismo código fuente y devuelven resultados independientes.",
    content: <FanOut labels={["Líneas", "Palabras", "Comentarios"]} caption="El padre integra los tres resultados en un único resumen." />,
  },
  matrix_mult: {
    title: "Distribución del cálculo",
    description: "Los tres hijos calculan regiones distintas de la matriz resultante.",
    content: <FanOut labels={["Hijo 1", "Hijo 2", "Hijo 3"]} caption="H1: bajo diagonal. H2: sobre diagonal. H3: diagonal principal." />,
  },
  "ai-models-pipes": {
    title: "Distribución de archivos",
    description: "El padre reparte nombres de archivos entre los hijos y recibe un acumulado de cada uno.",
    content: <FanOut labels={["Archivo(s) A", "Archivo(s) B", "Archivo(s) C"]} caption="Cada resultado contiene los tokens de entrada y salida del modelo solicitado." />,
  },
  gates: {
    title: "Servidor y compuertas",
    description: "Los cinco hijos se crean una vez; cada uno controla una compuerta mediante el estado compartido.",
    content: <NamedTree nodes={[
      { x: 250, y: 42, label: "Padre" }, { x: 55, y: 152, label: "Hijo 1" }, { x: 153, y: 152, label: "Hijo 2" },
      { x: 250, y: 152, label: "Hijo 3" }, { x: 347, y: 152, label: "Hijo 4" }, { x: 445, y: 152, label: "Hijo 5" },
    ]} edges={[[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]} caption="El padre enruta la solicitud a la compuerta indicada." />,
  },
  fired: {
    title: "Ciclo de simulación",
    description: "La matriz compartida avanza por las fases del incendio antes de iniciar el siguiente periodo.",
    content: <LinearPipeline labels={["Estado t", "Propagación", "Consumo", "Revisión", "Estado t+1"]} caption="Los hijos procesan cada fase en paralelo; el padre actualiza el ciclo." />,
  },
  snail_matrix: {
    title: "Sectores anulares de la matriz",
    description: "Cada hijo calcula un anillo distinto y el padre imprime la matriz final compartida.",
    content: <FanOut labels={["Hijo 1", "Hijo 2", "Hijo 3"]} caption="Cada color lógico representa un anillo de dos filas y dos columnas." />,
  },
  norm_vector: {
    title: "Fases coordinadas del vector",
    description: "El mismo conjunto de hilos procesa sus rangos en normalización y después en escalamiento.",
    content: <LinearPipeline labels={["Vector", "Normalización", "Escalamiento", "Resultado"]} caption="Debe existir sincronización entre las dos fases." />,
  },
  class_gp1: {
    title: "Canal de control limitado",
    description: "El nodo emisor codifica la matriz mediante señales y el receptor la reconstruye.",
    content: <LinearPipeline labels={["Archivo", "Nodo", "Receptor"]} caption="Solo una señal puede recorrer el canal a la vez." />,
  },
  class_gp2: {
    title: "Enrutamiento por paridad",
    description: "El router divide las palabras del archivo entre los dos receptores según su línea.",
    content: <FanOut labels={["Líneas pares", "Líneas impares"]} caption="Cada receptor imprime los comandos que recibió por señales." />,
  },
  gpt_1: {
    title: "Árbol de procesos y señales",
    description: "La comunicación SIGUSR1 sigue el recorrido indicado después de crear este árbol.",
    content: <NamedTree nodes={[
      { x: 250, y: 35, label: "a" }, { x: 250, y: 105, label: "b" }, { x: 90, y: 185, label: "c" },
      { x: 250, y: 185, label: "d" }, { x: 410, y: 185, label: "e" }, { x: 90, y: 260, label: "g" },
      { x: 250, y: 260, label: "j" }, { x: 410, y: 260, label: "k" },
    ]} edges={[[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [3, 6], [4, 7]]} caption="a → b; b crea c, d y e; cada rama crea un último hijo." />,
  },
  gpt_2: {
    title: "Árbol de procesos y token SIGUSR1",
    description: "Los nodos repetidos tienen identidad distinta aunque compartan la misma letra en el enunciado.",
    content: <NamedTree nodes={[
      { x: 250, y: 28, label: "a" }, { x: 250, y: 82, label: "b" }, { x: 85, y: 145, label: "c" },
      { x: 250, y: 145, label: "i₁" }, { x: 415, y: 145, label: "d" }, { x: 85, y: 205, label: "f" },
      { x: 85, y: 265, label: "g" }, { x: 250, y: 205, label: "i₂" }, { x: 415, y: 205, label: "k₁" }, { x: 415, y: 265, label: "k₂" },
    ]} edges={[[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [5, 6], [3, 7], [4, 8], [8, 9]]} caption="El token baja por cada rama y retorna según la secuencia del parcial." />,
  },
  workshop: {
    title: "Jerarquía para el ciclo de señales",
    description: "Cada repetición recorre H2, sus hijos, H1, sus hijos y regresa al padre.",
    content: <NamedTree nodes={[
      { x: 250, y: 42, label: "Padre" }, { x: 135, y: 138, label: "H1" }, { x: 365, y: 138, label: "H2" },
      { x: 75, y: 235, label: "H11" }, { x: 195, y: 235, label: "H12" }, { x: 305, y: 235, label: "H21" }, { x: 425, y: 235, label: "H22" },
    ]} edges={[[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]]} caption="Árbol persistente para las n repeticiones de SIGUSR1." />,
  },
  work_2: {
    title: "Árbol de procesos del taller",
    description: "El orden de señales visita ramas y retorna por la misma estructura.",
    content: <NamedTree nodes={[
      { x: 250, y: 35, label: "a" }, { x: 85, y: 110, label: "b" }, { x: 250, y: 110, label: "c" }, { x: 415, y: 110, label: "d" },
      { x: 85, y: 190, label: "e" }, { x: 250, y: 190, label: "f" }, { x: 415, y: 190, label: "g" }, { x: 250, y: 245, label: "h" }, { x: 250, y: 290, label: "i" },
    ]} edges={[[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6], [5, 7], [7, 8]]} caption="a crea b, c y d; las ramas continúan como especifica el parcial." />,
  },
  work_3: {
    title: "Árbol de procesos del taller",
    description: "Las señales recorren las ramas b-g, d-i y f-k en el orden exigido.",
    content: <NamedTree nodes={[
      { x: 250, y: 35, label: "a" }, { x: 60, y: 120, label: "b" }, { x: 155, y: 120, label: "c" }, { x: 250, y: 120, label: "d" }, { x: 345, y: 120, label: "e" }, { x: 440, y: 120, label: "f" },
      { x: 60, y: 220, label: "g" }, { x: 250, y: 220, label: "i" }, { x: 440, y: 220, label: "k" },
    ]} edges={[[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [3, 7], [5, 8]]} caption="El padre crea cinco hijos; b, d y f crean respectivamente g, i y k." />,
  },
  n_children_and_pipes: {
    title: "Anillo de procesos",
    description: "El mensaje recorre los hijos y vuelve al proceso padre.",
    content: <Ring label="Padre -> Hijo 0 -> Hijo 1 -> ... -> Hijo n-1 -> Padre" />,
  },
  ring_pipes: {
    title: "Anillo de tuberías",
    description: "Todos los hijos existen antes de que el padre inicie la comunicación.",
    content: <Ring label="El mensaje se transmite por el anillo hasta regresar al padre." />,
  },
  brotherhood_of_pipes: {
    title: "Comunicación entre hermanos",
    description: "El primer hijo inicia el envío y el mensaje avanza hasta el último hermano.",
    content: <LinearPipeline labels={["Hijo 1", "Hijo 2", "…", "Hijo N"]} caption="El mensaje avanza entre hermanos por tuberías." />,
  },
  "system-v-fifos-router": {
    title: "Canal de control en anillo",
    description: "El router padre y los sensores comparten un único recorrido de mensajes.",
    content: <Ring label="Router padre -> Sensor 1 -> Sensor 2 -> ... -> Router padre" />,
  },
};

export function LabProcessDiagram({ challengeId }: { challengeId: string }) {
  const diagram = diagrams[challengeId];
  if (!diagram) return null;

  return (
    <figure className="my-8 break-inside-avoid rounded-lg border border-border/70 bg-muted/25 p-4 text-foreground print:border-border print:bg-transparent md:p-5">
      <figcaption className="mb-4">
        <h2 className="font-serif text-lg font-semibold">{diagram.title}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{diagram.description}</p>
      </figcaption>
      <div className="mx-auto max-w-xl border-y border-border/55 py-3">{diagram.content}</div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Esquema reconstruido para este parcial. No corresponde a la fotografía fuente.</p>
    </figure>
  );
}
