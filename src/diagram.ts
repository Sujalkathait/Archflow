// ArchFlow diagram model, palettes, legends and templates.

export type DiagramType = "architecture" | "er" | "class" | "sequence" | "flowchart";

export type EdgeStyle = "solid" | "dashed";
export type EdgeMarker =
  | "arrow" | "open" | "triangle" | "diamond" | "diamondHollow" | "none"
  | "one" | "crow" | "zeroOrMany" | "oneOrMany" | "zeroOrOne";

/** The user-facing arrow choice stored on an edge. Geometry alone cannot
 * distinguish e.g. Request/Response from Bidirectional, so the chooser
 * records the exact card the user picked. Absent on legacy edges. */
export type ArrowKind =
  | "plain" | "motion" | "dashed" | "dashed-motion" | "data-flow"
  | "request-response" | "bidirectional"
  | "arch-sync" | "arch-async"
  | "er-one-one" | "er-one-many" | "er-one-one-or-many" | "er-many-many"
  | "er-zero-or-one-many"
  | "class-association" | "class-inheritance" | "class-realization"
  | "class-aggregation" | "class-composition" | "class-dependency"
  | "seq-sync" | "seq-async" | "seq-return" | "seq-self"
  | "flow-next" | "flow-yes" | "flow-no" | "flow-loop";

export type FontKind = "hand" | "sans" | "mono";

export const FONT_STACKS: Record<FontKind, string> = {
  hand: "'ArchFlow Hand', 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Chalkboard SE', cursive",
  sans: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
};

export interface DNode {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h?: number;
  fields: string[];
  tone: string;
  /** Real/brand icon key (brand nodes and palette-added components). */
  icon?: string;
  /** Per-node text styling (free text, shapes, labels). */
  font?: FontKind;
  fontSize?: number;
  bold?: boolean;
  color?: string;
  /** Explanation-panel text (defaults from explainOf when unset). */
  explain?: string;
  /** Group id: grouped nodes select and move together. */
  group?: string;
  /** Simple Excalidraw-style styling (all optional, legacy-safe). */
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  strokeStyle?: "solid" | "dashed" | "dotted";
  opacity?: number;
  textAlign?: "left" | "center" | "right";
  edgeStyle?: "sharp" | "round";
  locked?: boolean;
  /** Freehand draw points, "x,y x,y ..." relative to node x/y. */
  points?: string;
}

export interface DEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  style: EdgeStyle;
  marker: EdgeMarker;
  /** Exact arrow-chooser card (Plain, Motion, ER 1-N, ...), when chosen. */
  arrowKind?: ArrowKind;
  /** Marker at the source end (Crow's Foot, composition diamond, ...). */
  startMarker?: EdgeMarker;
  /** Sequence diagrams: vertical offset of the message line. */
  seqY?: number;
  /** Label position along the line, 0..1 (default 0.5). */
  labelT?: number;
  /** Animated flow (packet + moving dashes). Explicit true = Motion arrow,
   * explicit false = Plain/no-motion arrow. Absent = legacy edge, follows
   * the global Motion toggle. */
  motion?: boolean;
  speed?: "slow" | "normal" | "fast";
  packetColor?: string;
  /** Route shape between the two components. Default straight. */
  route?: "straight" | "elbow" | "curved";
  /** Line colour (hex). Default theme edge colour. */
  color?: string;
  /** Line thickness in px. Default 1.9. */
  width?: number;
  /** Cardinality / role labels at each end (ER especially). */
  startLabel?: string;
  endLabel?: string;
}

export interface DiagramData {
  /** Schema version of the saved JSON. Absent = v1 (pre-versioning). */
  version?: number;
  nodes: DNode[];
  edges: DEdge[];
  settings?: { font?: FontKind; sketch?: boolean; iconStyle?: "3d" | "flat" | "sketch"; canvasBg?: string };
}

let counter = 0;
export function uid(prefix = "n"): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export const TYPE_META: Record<
  DiagramType,
  { label: string; short: string; icon: string; tone: string; blurb: string }
> = {
  architecture: {
    label: "Architecture / HLD",
    short: "HLD",
    icon: "service",
    tone: "teal",
    blurb: "Layered system design with services, data and queues",
  },
  er: {
    label: "ER Diagram",
    short: "ER",
    icon: "table",
    tone: "amber",
    blurb: "Entities, fields, keys and cardinality",
  },
  class: {
    label: "Class Diagram",
    short: "Class",
    icon: "class",
    tone: "violet",
    blurb: "Classes, attributes, methods and relationships",
  },
  sequence: {
    label: "Sequence Diagram",
    short: "Sequence",
    icon: "participant",
    tone: "sky",
    blurb: "Actors, lifelines and ordered messages",
  },
  flowchart: {
    label: "Flowchart",
    short: "Flow",
    icon: "decision",
    tone: "rose",
    blurb: "Start, process, decision and input/output steps",
  },
};

export const TYPE_ORDER: DiagramType[] = ["architecture", "er", "class", "sequence", "flowchart"];

export const TONES: Record<string, { light: string; dark: string; head: string; headDark: string }> = {
  teal: { light: "#ccfbf1", dark: "#134e4a", head: "#0f766e", headDark: "#115e59" },
  amber: { light: "#fef3c7", dark: "#451a03", head: "#b45309", headDark: "#92400e" },
  violet: { light: "#ede9fe", dark: "#2e1065", head: "#6d28d9", headDark: "#5b21b6" },
  sky: { light: "#e0f2fe", dark: "#082f49", head: "#0369a1", headDark: "#075985" },
  rose: { light: "#ffe4e6", dark: "#4c0519", head: "#be123c", headDark: "#9f1239" },
  emerald: { light: "#d1fae5", dark: "#022c22", head: "#047857", headDark: "#065f46" },
  orange: { light: "#ffedd5", dark: "#431407", head: "#c2410c", headDark: "#9a3412" },
  stone: { light: "#e7e5e4", dark: "#292524", head: "#57534e", headDark: "#44403c" },
};

export function toneOf(node: DNode) {
  return TONES[node.tone] ?? TONES.stone!;
}

const TABLE_KINDS = new Set(["entity", "class", "interface", "abstract", "enum"]);
export const isTableKind = (kind: string) => TABLE_KINDS.has(kind);
export const isBoundaryKind = (kind: string) =>
  ["boundary", "alt", "opt", "loop", "par"].includes(kind);

export function nodeHeight(node: DNode): number {
  if (isBoundaryKind(node.kind)) return node.h ?? 300;
  if (isTableKind(node.kind)) return 42 + Math.max(node.fields.length, 1) * 20 + 8;
  if (node.kind === "decision") return 108;
  if (node.kind === "connector") return 56;
  if (node.kind === "participant" || node.kind === "actor") return 66;
  if (node.kind === "note") return 42 + Math.max(node.fields.length, 1) * 18 + 6;
  if (node.kind === "brand") return Math.round(node.w * 0.84);
  if (node.kind === "text") {
    const size = node.fontSize ?? 22;
    return Math.max(1, node.title.split("\n").length) * size * 1.3 + 8;
  }
  if (["rect", "ellipse", "diamondShape", "line", "sticky", "draw"].includes(node.kind)) return node.h ?? (node.kind === "sticky" ? 120 : 92);
  if (["terminator", "process", "io", "subprocess", "document"].includes(node.kind)) return 58;
  return node.subtitle ? 78 : 66;
}

/** Bottom of a sequence lifeline. */
export const LIFELINE_LEN = 680;

export interface PaletteItem {
  kind: string;
  label: string;
  title?: string;
  icon: string;
  category: string;
  tone: string;
  w: number;
  h?: number;
  subtitle: string;
  fields: string[];
}

const brand = (
  icon: string, label: string, category: string, tone: string,
): PaletteItem => ({
  kind: "brand", label, icon, category, tone, w: 160,
  subtitle: category.replace(" Databases", " DB").replace(" / Wide-Column", ""),
  fields: [],
});

const arch = (
  kind: string, label: string, category: string, tone: string, subtitle: string,
): PaletteItem => ({ kind: "brand", label, icon: kind, category, tone, w: 160, subtitle, fields: [] });

export const PALETTES: Record<DiagramType, PaletteItem[]> = {
  architecture: [
    arch("client", "Client / User", "Client", "sky", "Web + Mobile App"),
    arch("mobile", "Mobile App", "Client", "sky", "iOS / Android"),
    arch("browser", "Web Browser", "Client", "sky", "Chrome / Safari"),
    arch("gateway", "API Gateway", "Network", "amber", "Routing & rate limit"),
    arch("loadbalancer", "Load Balancer", "Network", "emerald", "Distributes traffic"),
    arch("cdn", "CDN", "Network", "sky", "Edge cache"),
    arch("dns", "DNS", "Network", "teal", "Domain routing"),
    arch("firewall", "Firewall / WAF", "Network", "rose", "Blocks attacks"),
    arch("service", "Microservice", "Compute", "violet", "Backend service"),
    arch("webserver", "Web Server", "Compute", "sky", "Nginx / Apache"),
    arch("container", "Container", "Compute", "sky", "Docker"),
    arch("cloud", "Cloud", "Compute", "sky", "Cloud platform"),
    arch("aws", "AWS Cloud", "Compute", "orange", "Amazon Web Services"),
    arch("azure", "Azure Cloud", "Compute", "sky", "Microsoft Azure"),
    arch("database", "SQL Database", "Data", "amber", "Relational DB"),
    arch("nosql", "NoSQL DB", "Data", "violet", "Key-value / wide column"),
    arch("cache", "Cache / Redis", "Data", "rose", "Redis in-memory"),
    arch("folder", "File Storage", "Data", "amber", "Files & uploads"),
    arch("search", "Search Engine", "Data", "teal", "Elasticsearch"),
    arch("analytics", "Analytics", "Data", "violet", "Reports & metrics"),
    arch("kafka", "Kafka", "Messaging", "stone", "Event streaming"),
    arch("queue", "Message Queue", "Messaging", "orange", "RabbitMQ / SQS"),
    arch("eventbus", "Event Bus", "Messaging", "teal", "Pub / Sub events"),
    arch("email", "Email Service", "Messaging", "sky", "SMTP / SES"),
    arch("notify", "Notification", "Messaging", "amber", "Push / SMS alerts"),
    arch("auth", "Auth Service", "Security", "amber", "Login & JWT"),
    arch("oauth", "OAuth / SSO", "Security", "violet", "Google / GitHub login"),
    arch("secrets", "Secrets Manager", "Security", "rose", "API keys & vault"),
    arch("vpn", "VPN", "Security", "teal", "Private tunnel"),
    arch("ratelimit", "Rate Limiter", "Security", "orange", "Abuse protection"),
    arch("external", "External API", "External", "stone", "Third-party API"),
    arch("payment", "Payment Gateway", "External", "sky", "Razorpay / Stripe"),

    // --- Real brand library, grouped like a Types-of-Databases chart ---
    brand("postgres", "PostgreSQL", "Relational Databases", "sky"),
    brand("mysql", "MySQL", "Relational Databases", "teal"),
    brand("mariadb", "MariaDB", "Relational Databases", "orange"),
    brand("sqlite", "SQLite", "Relational Databases", "sky"),
    brand("sqlserver", "SQL Server", "Relational Databases", "rose"),
    brand("oracle", "Oracle DB", "Relational Databases", "rose"),
    brand("firebird", "Firebird", "Relational Databases", "orange"),
    brand("mongo", "MongoDB", "Document Stores", "emerald"),
    brand("couchdb", "CouchDB", "Document Stores", "rose"),
    brand("firebase", "Firebase", "Document Stores", "amber"),
    brand("dynamodb", "DynamoDB", "Document Stores", "sky"),
    brand("rethinkdb", "RethinkDB", "Document Stores", "teal"),
    brand("pouchdb", "PouchDB", "Document Stores", "emerald"),
    brand("cosmosdb", "Cosmos DB", "Document Stores", "sky"),
    brand("cache", "Redis", "Key-Value / Cache", "rose"),
    brand("memcached", "Memcached", "Key-Value / Cache", "sky"),
    brand("infinispan", "Infinispan", "Key-Value / Cache", "rose"),
    brand("cassandra", "Cassandra", "Columnar / Wide-Column", "teal"),
    brand("hbase", "HBase", "Columnar / Wide-Column", "orange"),
    brand("clickhouse", "ClickHouse", "Columnar / Wide-Column", "amber"),
    brand("redshift", "Redshift", "Columnar / Wide-Column", "rose"),
    brand("bigtable", "Bigtable", "Columnar / Wide-Column", "sky"),
    brand("scylladb", "ScyllaDB", "Columnar / Wide-Column", "violet"),
    brand("monetdb", "MonetDB", "Columnar / Wide-Column", "sky"),
    brand("druid", "Apache Druid", "Columnar / Wide-Column", "orange"),
    brand("kudu", "Apache Kudu", "Columnar / Wide-Column", "amber"),
    brand("accumulo", "Accumulo", "Columnar / Wide-Column", "teal"),
    brand("neo4j", "Neo4j", "Graph Databases", "sky"),
    brand("janusgraph", "JanusGraph", "Graph Databases", "teal"),
    brand("neptune", "Neptune", "Graph Databases", "sky"),
    brand("memgraph", "Memgraph", "Graph Databases", "violet"),
    brand("dgraph", "Dgraph", "Graph Databases", "orange"),
    brand("pinecone", "Pinecone", "Vector Databases", "emerald"),
    brand("milvus", "Milvus", "Vector Databases", "sky"),
    brand("weaviate", "Weaviate", "Vector Databases", "emerald"),
    brand("qdrant", "Qdrant", "Vector Databases", "rose"),
    brand("influxdb", "InfluxDB", "Time Series", "sky"),
    brand("timescaledb", "TimescaleDB", "Time Series", "amber"),
    brand("pinot", "Apache Pinot", "Time Series", "violet"),
    brand("arangodb", "ArangoDB", "Multi-Model / Object", "emerald"),
    brand("orientdb", "OrientDB", "Multi-Model / Object", "orange"),
    brand("couchbase", "Couchbase", "Multi-Model / Object", "rose"),
    brand("bucket", "Object Storage", "Multi-Model / Object", "orange"),
    brand("foundationdb", "FoundationDB", "Multi-Model / Object", "sky"),
    brand("ignite", "Apache Ignite", "Multi-Model / Object", "rose"),
    brand("perst", "Perst", "Multi-Model / Object", "orange"),
    brand("aws", "AWS", "Cloud & DevOps", "orange"),
    brand("azure", "Microsoft Azure", "Cloud & DevOps", "sky"),
    brand("gcp", "Google Cloud", "Cloud & DevOps", "emerald"),
    brand("container", "Docker", "Cloud & DevOps", "sky"),
    brand("kubernetes", "Kubernetes", "Cloud & DevOps", "sky"),
    brand("kafka", "Apache Kafka", "Cloud & DevOps", "stone"),
    brand("rabbitmq", "RabbitMQ", "Cloud & DevOps", "orange"),
    brand("nginx", "Nginx", "Cloud & DevOps", "emerald"),
    brand("nodejs", "Node.js", "Cloud & DevOps", "emerald"),
    brand("react", "React", "Cloud & DevOps", "sky"),
    brand("nextjs", "Next.js", "Cloud & DevOps", "stone"),
    brand("python", "Python", "Cloud & DevOps", "amber"),
    brand("java", "Java", "Cloud & DevOps", "orange"),
    brand("golang", "Go", "Cloud & DevOps", "sky"),
    brand("github", "GitHub", "Cloud & DevOps", "stone"),
    brand("gitlab", "GitLab", "Cloud & DevOps", "orange"),
    brand("jenkins", "Jenkins", "Cloud & DevOps", "rose"),
    brand("terraform", "Terraform", "Cloud & DevOps", "violet"),
    brand("cloudflare", "Cloudflare", "Cloud & DevOps", "orange"),
    brand("vercel", "Vercel", "Cloud & DevOps", "stone"),
    brand("supabase", "Supabase", "Cloud & DevOps", "emerald"),
    brand("neon", "Neon", "Cloud & DevOps", "emerald"),
    brand("render", "Render", "Cloud & DevOps", "stone"),
    brand("upstash", "Upstash", "Cloud & DevOps", "emerald"),
    brand("linux", "Linux", "Cloud & DevOps", "amber"),
    brand("android", "Android", "Cloud & DevOps", "emerald"),
    brand("apple", "iOS / Apple", "Cloud & DevOps", "stone"),

    { kind: "brand", label: "Driver App", icon: "driver", category: "System Design", tone: "sky", w: 160, subtitle: "Driver phone", fields: [] },
    { kind: "brand", label: "User App", icon: "userPhone", category: "System Design", tone: "sky", w: 160, subtitle: "Rider phone", fields: [] },
    { kind: "brand", label: "WebSocket", icon: "websocket", category: "System Design", tone: "teal", w: 160, subtitle: "Live connection", fields: [] },
    { kind: "brand", label: "Scheduler", icon: "scheduler", category: "System Design", tone: "amber", w: 160, subtitle: "Cron / jobs", fields: [] },
    { kind: "brand", label: "Location Service", icon: "location", category: "System Design", tone: "rose", w: 160, subtitle: "Geo tracking", fields: [] },
    { kind: "brand", label: "Fare Calculator", icon: "fare", category: "System Design", tone: "emerald", w: 160, subtitle: "Pricing engine", fields: [] },
    { kind: "brand", label: "Config Cache", icon: "config", category: "System Design", tone: "violet", w: 160, subtitle: "Settings cache", fields: [] },
    { kind: "brand", label: "Trip Service", icon: "trip", category: "System Design", tone: "amber", w: 160, subtitle: "Trip management", fields: [] },
    { kind: "brand", label: "Cron Job", icon: "scheduler", category: "System Design", tone: "orange", w: 160, subtitle: "Every minute", fields: [] },
    { kind: "boundary", label: "Boundary / Zone", icon: "boundary", category: "Layout", tone: "stone", w: 440, h: 340, subtitle: "", fields: [] },
  ],
  er: [
    {
      kind: "entity", label: "Entity / Table", title: "NewEntity", icon: "table", category: "Entities", tone: "amber", w: 260, subtitle: "",
      fields: ["id INT [PK]", "name VARCHAR", "created_at TIMESTAMP"],
    },
    {
      kind: "entity", label: "Junction Table", title: "JunctionTable", icon: "table", category: "Entities", tone: "orange", w: 260, subtitle: "",
      fields: ["id INT [PK]", "left_id INT [FK]", "right_id INT [FK]"],
    },
  ],
  class: [
    {
      kind: "class", label: "Class", title: "NewClass", icon: "class", category: "Classes", tone: "violet", w: 260, subtitle: "",
      fields: ["-id: int", "-name: string", "+getName(): string"],
    },
    {
      kind: "interface", label: "Interface", title: "INewInterface", icon: "interface", category: "Classes", tone: "sky", w: 260, subtitle: "\u00abinterface\u00bb",
      fields: ["+execute(): void"],
    },
    {
      kind: "abstract", label: "Abstract Class", title: "AbstractClass", icon: "abstract", category: "Classes", tone: "rose", w: 260, subtitle: "\u00ababstract\u00bb",
      fields: ["-id: int", "+describe(): string"],
    },
    {
      kind: "enum", label: "Enum", title: "Status", icon: "enum", category: "Classes", tone: "emerald", w: 230, subtitle: "\u00abenum\u00bb",
      fields: ["ACTIVE", "INACTIVE"],
    },
  ],
  sequence: [
    { kind: "actor", label: "Actor", icon: "actor", category: "Participants", tone: "sky", w: 165, subtitle: "", fields: [] },
    { kind: "participant", label: "Participant", icon: "participant", category: "Participants", tone: "teal", w: 175, subtitle: "", fields: [] },
    { kind: "alt", label: "Alt Fragment", title: "alt  [condition]", icon: "fragment", category: "Fragments", tone: "amber", w: 420, h: 180, subtitle: "", fields: [] },
    { kind: "opt", label: "Opt Fragment", title: "opt  [condition]", icon: "fragment", category: "Fragments", tone: "emerald", w: 420, h: 150, subtitle: "", fields: [] },
    { kind: "loop", label: "Loop Fragment", title: "loop  [while condition]", icon: "fragment", category: "Fragments", tone: "violet", w: 420, h: 180, subtitle: "", fields: [] },
    { kind: "par", label: "Par Fragment", title: "par  [parallel]", icon: "fragment", category: "Fragments", tone: "sky", w: 420, h: 180, subtitle: "", fields: [] },
    { kind: "note", label: "Note", icon: "note", category: "Fragments", tone: "amber", w: 200, subtitle: "", fields: ["Note text"] },
  ],
  flowchart: [
    { kind: "terminator", label: "Start / End", icon: "terminator", category: "Shapes", tone: "emerald", w: 220, subtitle: "", fields: [] },
    { kind: "process", label: "Process", icon: "process", category: "Shapes", tone: "sky", w: 240, subtitle: "", fields: [] },
    { kind: "decision", label: "Decision", icon: "decision", category: "Shapes", tone: "amber", w: 230, subtitle: "", fields: [] },
    { kind: "io", label: "Input / Output", icon: "io", category: "Shapes", tone: "violet", w: 250, subtitle: "", fields: [] },
    { kind: "subprocess", label: "Sub Process", icon: "subprocess", category: "Shapes", tone: "teal", w: 240, subtitle: "", fields: [] },
    { kind: "document", label: "Document", icon: "document", category: "Shapes", tone: "rose", w: 230, subtitle: "", fields: [] },
    { kind: "connector", label: "Connector", icon: "connector", category: "Shapes", tone: "stone", w: 56, subtitle: "", fields: [] },
  ],
};

export const LEGENDS: Record<DiagramType, string[]> = {
  architecture: [
    "Solid arrow — synchronous call",
    "Dashed arrow — asynchronous event / message",
    "Dashed box — domain / boundary / deployment zone",
    "Coloured icon = component type: cylinder = database, red layers = cache, cloud = cloud platform",
  ],
  er: [
    "[PK] primary key · [FK] foreign key · [UK] unique · [NULL] nullable",
    "Crow's Foot: bar = one · crow foot = many · circle = zero (optional)",
    "1 — 0..* one to zero-or-many · 1 — 1..* one to one-or-many",
  ],
  class: [
    "- private · + public · # protected",
    "Solid line + hollow triangle — Inheritance",
    "Dashed line + hollow triangle — Realization",
    "Filled diamond — Composition · Hollow diamond — Aggregation",
    "Dashed arrow — Dependency · Solid line — Association",
  ],
  sequence: [
    "Solid filled arrow — synchronous message · Open arrow — asynchronous",
    "Dashed arrow — return message · Loop arrow — self message",
    "Dashed vertical line — lifeline",
    "alt / opt / loop / par boxes — interaction fragments with editable condition",
  ],
  flowchart: [
    "Rounded — Start / End (terminator)",
    "Rectangle — Process",
    "Diamond — Decision (Yes / No branches)",
    "Parallelogram — Input / Output",
    "Rectangle with side bars — Sub Process",
  ],
};


// ---------- explanations (simple professional English, editable per node) ----------

const EXPLAIN_BY_KIND: Record<string, string> = {
  client: "User accesses the system through a web browser or mobile app.",
  mobile: "Mobile app on the user's phone. It sends requests to the backend over HTTPS.",
  browser: "Web browser client. It loads the UI and calls the backend APIs.",
  loadbalancer: "Distributes incoming traffic across multiple servers to ensure high availability and scalability.",
  gateway: "Manages API requests, performs authentication, rate limiting, and routes requests to appropriate services.",
  service: "Contains the core business logic and processes requests from the API Gateway.",
  webserver: "Serves web pages and static files, and forwards dynamic requests to the application.",
  container: "Packages the application with its dependencies so it runs the same everywhere.",
  kubernetes: "Orchestrates containers: scheduling, scaling, and self-healing across servers.",
  cloud: "Cloud platform that hosts the servers, storage, and managed services.",
  aws: "Amazon Web Services cloud: compute, storage, database, and networking services.",
  azure: "Microsoft Azure cloud: compute, storage, database, and networking services.",
  gcp: "Google Cloud Platform: compute, storage, database, and networking services.",
  database: "Stores permanent data securely and ensures data consistency and durability.",
  postgres: "PostgreSQL relational database. Stores structured data with strong consistency (ACID).",
  mysql: "MySQL relational database. Stores structured data in tables with relationships.",
  mongo: "MongoDB document database. Stores flexible JSON-like documents.",
  nosql: "NoSQL database for flexible, high-scale data that does not fit fixed tables.",
  cache: "Stores frequently used data in memory to reduce database load and provide faster response.",
  bucket: "Object storage for files and uploads. Cheap, durable, and accessed over HTTP.",
  folder: "File storage for uploads, documents, and static assets.",
  search: "Search engine that indexes data for fast full-text search.",
  analytics: "Collects metrics and events to build reports and dashboards.",
  kafka: "Event streaming platform. Producers publish events and consumers process them asynchronously.",
  queue: "Message queue that buffers work between services so spikes do not overload them.",
  eventbus: "Event bus that routes events from publishers to subscribers (pub/sub).",
  email: "Sends transactional emails such as OTPs, receipts, and password resets.",
  notify: "Sends push, SMS, and in-app notifications to users.",
  auth: "Handles login, tokens (JWT), and permission checks for every request.",
  oauth: "OAuth / single sign-on. Lets users log in with Google, GitHub, or a company account.",
  secrets: "Secrets manager / vault. Stores API keys and passwords encrypted, never in code.",
  vpn: "Virtual private network. Encrypted tunnel for private access to internal services.",
  ratelimit: "Rate limiter. Caps requests per user or IP to stop abuse and protect the backend.",
  external: "Third-party API provided by an outside company, called over HTTPS.",
  payment: "Processes card and UPI payments securely through a payment provider.",
  firewall: "Filters malicious traffic and blocks attacks before they reach the servers.",
  cdn: "Content delivery network. Caches static files near users for faster loading.",
  dns: "Translates the domain name to server addresses and routes users to the nearest region.",
  entity: "Database table. Each row is one record; fields are its columns with keys.",
  class: "UML class: attributes (data) and methods (behaviour) of one type of object.",
  interface: "Interface: a contract of methods that implementing classes must provide.",
  abstract: "Abstract class: shared base that cannot be instantiated directly.",
  enum: "Enumeration: a fixed set of named constant values.",
  actor: "External user or system that interacts with the system.",
  participant: "One component in the interaction, with its own lifeline over time.",
  terminator: "Start or end point of the flow.",
  process: "A processing step or action in the flow.",
  decision: "Decision point. The flow branches based on a Yes/No condition.",
  io: "Input or output step: data entered by the user or shown to the user.",
  subprocess: "A predefined sub-process: a group of steps defined elsewhere.",
  document: "A document or report produced by the flow.",
  brand: "Technology component in the system architecture.",
};

const EXPLAIN_BY_ICON: Record<string, string> = {
  render: "Render cloud hosting. Deploys and runs the backend service (Docker).",
  upstash: "Upstash Redis. Serverless Redis cache accessed over REST for fast redirect lookups.",
  neon: "Neon serverless PostgreSQL. Permanent storage for users, links and clicks.",
  react: "React frontend. The user interface that runs in the browser.",
  nodejs: "Node.js backend. REST API that creates short links and handles redirects.",
  vercel: "Vercel hosting. Serves the frontend and proxies API requests to the backend.",
  cache: "Redis in-memory cache / key-value store. Keeps hot data in RAM for microsecond reads.",
  postgres: EXPLAIN_BY_KIND.postgres!,
  mysql: EXPLAIN_BY_KIND.mysql!,
  mongo: EXPLAIN_BY_KIND.mongo!,
  container: "Docker container image. Packages the app with its dependencies to run anywhere.",
  kubernetes: EXPLAIN_BY_KIND.kubernetes!,
  kafka: EXPLAIN_BY_KIND.kafka!,
  bucket: EXPLAIN_BY_KIND.bucket!,
  aws: EXPLAIN_BY_KIND.aws!,
  azure: EXPLAIN_BY_KIND.azure!,
  gcp: EXPLAIN_BY_KIND.gcp!,
  driver: "Driver app. Sends live location and receives ride requests over WebSocket.",
  userPhone: "Rider app. Books rides, tracks the driver, and pays the fare.",
  websocket: "Persistent two-way connection for live location updates and ride requests.",
  scheduler: "Runs scheduled jobs, for example checking every minute for rides due now.",
  location: "Tracks driver locations and finds the nearest available drivers.",
  fare: "Calculates trip fare from distance, time, and pricing configuration.",
  config: "Caches configuration values so services read them without hitting the database.",
  trip: "Manages the trip lifecycle: created, started, finished, and cancelled states.",
  database: EXPLAIN_BY_KIND.database!,
  cloud: EXPLAIN_BY_KIND.cloud!,
  gateway: EXPLAIN_BY_KIND.gateway!,
  loadbalancer: EXPLAIN_BY_KIND.loadbalancer!,
  service: EXPLAIN_BY_KIND.service!,
  webserver: EXPLAIN_BY_KIND.webserver!,
  client: EXPLAIN_BY_KIND.client!,
  mobile: EXPLAIN_BY_KIND.mobile!,
  browser: EXPLAIN_BY_KIND.browser!,
  cdn: EXPLAIN_BY_KIND.cdn!,
  dns: EXPLAIN_BY_KIND.dns!,
  firewall: EXPLAIN_BY_KIND.firewall!,
  queue: EXPLAIN_BY_KIND.queue!,
  eventbus: EXPLAIN_BY_KIND.eventbus!,
  email: EXPLAIN_BY_KIND.email!,
  notify: EXPLAIN_BY_KIND.notify!,
  auth: EXPLAIN_BY_KIND.auth!,
  oauth: EXPLAIN_BY_KIND.oauth!,
  secrets: EXPLAIN_BY_KIND.secrets!,
  vpn: EXPLAIN_BY_KIND.vpn!,
  ratelimit: EXPLAIN_BY_KIND.ratelimit!,
  external: EXPLAIN_BY_KIND.external!,
  payment: EXPLAIN_BY_KIND.payment!,
  folder: EXPLAIN_BY_KIND.folder!,
  search: EXPLAIN_BY_KIND.search!,
  analytics: EXPLAIN_BY_KIND.analytics!,
  nosql: EXPLAIN_BY_KIND.nosql!,
  appserver: EXPLAIN_BY_KIND.service!,
  cacheBolt: EXPLAIN_BY_KIND.cache!,
  databaseRed: EXPLAIN_BY_KIND.database!,
};

export function explainOf(node: DNode): string {
  if (node.explain && node.explain.trim()) return node.explain;
  if (node.icon && EXPLAIN_BY_ICON[node.icon]) return EXPLAIN_BY_ICON[node.icon]!;
  const byKind = EXPLAIN_BY_KIND[node.kind];
  if (byKind) return byKind;
  if (node.kind === "brand") return `${node.title} — ${node.subtitle || "technology component"} used in this system.`;
  return node.subtitle ? `${node.title}: ${node.subtitle}.` : `${node.title} component in this diagram.`;
}

/** Nodes shown in the Explanation panel, in flow order. */
export function explainNodes(nodes: DNode[], type: DiagramType): DNode[] {
  const skip = new Set(["boundary", "alt", "opt", "loop", "par", "text", "line", "connector", "draw"]);
  const list = nodes.filter((n) => !skip.has(n.kind));
  if (type === "sequence") return [...list].sort((a, b) => a.x - b.x || a.y - b.y);
  return [...list].sort((a, b) => a.y - b.y || a.x - b.x);
}

// ---------- template builders ----------

function n(
  id: string, kind: string, title: string, x: number, y: number,
  opts: Partial<DNode> = {},
): DNode {
  return {
    id, kind, title, subtitle: "", x, y, w: 210, fields: [], tone: "stone", ...opts,
  };
}

function e(
  id: string, source: string, target: string, label: string,
  opts: Partial<DEdge> = {},
): DEdge {
  return { id, source, target, label, style: "solid", marker: "arrow", ...opts };
}

function architectureEcommerce(): DiagramData {
  const nodes: DNode[] = [
    n("b-edge", "boundary", "Edge & Security", 16, 16, { w: 300, h: 540 }),
    n("b-app", "boundary", "Application Services", 348, 16, { w: 640, h: 540 }),
    n("b-data", "boundary", "Data & Messaging", 1020, 16, { w: 324, h: 540 }),
    n("client", "client", "Client", 56, 80, { w: 220, tone: "sky", subtitle: "Web + Mobile App" }),
    n("gateway", "gateway", "API Gateway", 56, 240, { w: 220, tone: "teal", subtitle: "& Load Balancer" }),
    n("auth", "auth", "Auth & Rate Limit", 56, 400, { w: 220, tone: "rose", subtitle: "JWT · throttling" }),
    n("user-svc", "service", "User Service", 392, 70, { w: 220, tone: "violet", subtitle: "Accounts & profiles" }),
    n("product-svc", "service", "Product Service", 720, 70, { w: 220, tone: "violet", subtitle: "Catalogue & search" }),
    n("order-svc", "service", "Order Service", 392, 230, { w: 220, tone: "violet", subtitle: "Cart & checkout" }),
    n("inventory-svc", "service", "Inventory Service", 720, 230, { w: 220, tone: "violet", subtitle: "Stock levels" }),
    n("payment-svc", "service", "Payment Service", 392, 400, { w: 220, tone: "violet", subtitle: "Charges & refunds" }),
    n("pay-gw", "payment", "Payment Gateway", 720, 400, { w: 220, tone: "stone", subtitle: "Razorpay / Stripe" }),
    n("db", "postgres", "Database", 1072, 70, { w: 220, tone: "sky", subtitle: "PostgreSQL" }),
    n("cache", "cache", "Cache", 1072, 230, { w: 220, tone: "rose", subtitle: "Redis" }),
    n("kafka", "kafka", "Message Queue", 1072, 400, { w: 220, tone: "orange", subtitle: "Kafka events" }),
  ];
  const edges: DEdge[] = [
    e("e1", "client", "gateway", "HTTPS requests"),
    e("e2", "gateway", "auth", "verify token"),
    e("e3", "gateway", "user-svc", "routes"),
    e("e4", "gateway", "product-svc", "routes"),
    e("e5", "gateway", "order-svc", "routes"),
    e("e6", "order-svc", "inventory-svc", "checks stock"),
    e("e7", "order-svc", "payment-svc", "initiates payment"),
    e("e8", "payment-svc", "pay-gw", "charges card"),
    e("e9", "product-svc", "db", "reads / writes"),
    e("e10", "order-svc", "db", "saves orders"),
    e("e11", "product-svc", "cache", "cached catalogue"),
    e("e12", "order-svc", "kafka", "OrderCreated event", { style: "dashed" }),
    e("e13", "inventory-svc", "kafka", "StockUpdated event", { style: "dashed" }),
    e("e14", "kafka", "inventory-svc", "consumes events", { style: "dashed" }),
  ];
  return { nodes, edges };
}


function architectureHldExample(): DiagramData {
  const cx = 330, w = 320;
  const rows: [string, string, string, string, string, string][] = [
    // id, kind, title, subtitle, tone, icon
    ["client", "client", "Client", "Web Browser / Mobile App", "sky", "browser"],
    ["lb", "loadbalancer", "Load Balancer", "Distributes traffic", "emerald", "loadbalancer"],
    ["gateway", "gateway", "API Gateway", "Auth · rate limit · routing", "amber", "gateway"],
    ["app", "service", "Application Server", "Core business logic", "violet", "appserver"],
    ["cache", "cache", "Cache", "In-memory · Redis", "teal", "cacheBolt"],
    ["db", "database", "Database", "Permanent storage", "rose", "databaseRed"],
  ];
  const nodes: DNode[] = rows.map(([id, kind, title, subtitle, tone, icon], i) =>
    n(id, kind, title, cx, 36 + i * 132, { w, tone, subtitle, icon, explain: EXPLAIN_BY_KIND[kind] }));
  const edges: DEdge[] = rows.slice(0, -1).map((r, i) =>
    e(`e${i + 1}`, r[0], rows[i + 1]![0], ""));
  return { nodes, edges };
}

function architectureFileSharing(): DiagramData {
  const nodes: DNode[] = [
    n("b-edge", "boundary", "Client & Edge", 16, 16, { w: 300, h: 540 }),
    n("b-app", "boundary", "Application Services", 348, 16, { w: 640, h: 540 }),
    n("b-store", "boundary", "Storage & Jobs", 1020, 16, { w: 324, h: 540 }),
    n("client", "client", "Client", 56, 80, { w: 220, tone: "sky", subtitle: "Browser / Mobile" }),
    n("gateway", "gateway", "API Gateway", 56, 240, { w: 220, tone: "teal", subtitle: "Routing & limits" }),
    n("auth", "auth", "Auth Service", 392, 70, { w: 220, tone: "rose", subtitle: "Guest + accounts" }),
    n("upload", "service", "Upload Service", 720, 70, { w: 220, tone: "violet", subtitle: "Chunked uploads" }),
    n("share", "service", "Share Link Service", 392, 230, { w: 220, tone: "violet", subtitle: "6-digit code + QR" }),
    n("download", "service", "Download Service", 720, 230, { w: 220, tone: "violet", subtitle: "Expiry & limits" }),
    n("cron", "service", "Cleanup Cron", 392, 400, { w: 220, tone: "orange", subtitle: "Deletes expired files" }),
    n("queue", "queue", "Job Queue", 720, 400, { w: 220, tone: "orange", subtitle: "Scan & notify jobs" }),
    n("object", "bucket", "Object Storage", 1072, 70, { w: 220, tone: "amber", subtitle: "File bytes (private)" }),
    n("meta", "database", "Metadata DB", 1072, 230, { w: 220, tone: "amber", subtitle: "Codes, expiry, counts" }),
    n("cache", "cache", "Cache", 1072, 400, { w: 220, tone: "rose", subtitle: "Hot share codes" }),
  ];
  const edges: DEdge[] = [
    e("e1", "client", "gateway", "HTTPS"),
    e("e2", "gateway", "auth", "verify"),
    e("e3", "gateway", "upload", "upload file"),
    e("e4", "gateway", "download", "download by code"),
    e("e5", "upload", "object", "stores bytes"),
    e("e6", "upload", "share", "create code"),
    e("e7", "share", "meta", "saves metadata"),
    e("e8", "download", "meta", "checks expiry / limit"),
    e("e9", "download", "object", "streams file"),
    e("e10", "share", "cache", "caches code", { style: "dashed" }),
    e("e11", "cron", "meta", "finds expired", { style: "dashed" }),
    e("e12", "cron", "object", "deletes bytes", { style: "dashed" }),
    e("e13", "download", "queue", "receipt job", { style: "dashed" }),
  ];
  return { nodes, edges };
}

function erEcommerce(): DiagramData {
  // E-commerce Orders: the classic junction-table example. OrderItem joins
  // Order and Product (many-to-many) and freezes unit_price at order time.
  const t = (id: string, title: string, x: number, y: number, tone: string, fields: string[], explain: string) =>
    n(id, "entity", title, x, y, { w: 260, tone, fields, explain });
  const nodes: DNode[] = [
    t("user", "User", 40, 40, "amber", [
      "user_id INT [PK]", "name VARCHAR", "email VARCHAR [UK]",
      "password_hash VARCHAR", "created_at TIMESTAMP",
    ], "Registered customer. One user places many orders; email is unique."),
    t("order", "Order", 420, 40, "violet", [
      "order_id INT [PK]", "user_id INT [FK]", "status VARCHAR",
      "total_amount DECIMAL", "ordered_at TIMESTAMP",
    ], "One checkout by a user. Belongs to exactly one user and has many line items."),
    t("payment", "Payment", 800, 40, "rose", [
      "payment_id INT [PK]", "order_id INT [FK]", "method VARCHAR",
      "amount DECIMAL", "status VARCHAR", "paid_at TIMESTAMP",
    ], "Payment for one order. One-to-one with Order in this simple model."),
    t("product", "Product", 420, 380, "sky", [
      "product_id INT [PK]", "name VARCHAR", "price DECIMAL",
      "stock INT", "created_at TIMESTAMP",
    ], "Catalogue product with its current price. Old orders keep their frozen price in OrderItem."),
    t("order-item", "OrderItem", 40, 380, "orange", [
      "order_item_id INT [PK]", "order_id INT [FK]", "product_id INT [FK]",
      "quantity INT", "unit_price DECIMAL",
    ], "Junction table between Order and Product. unit_price freezes the price at order time, so later price changes do not rewrite history."),
  ];
  const edges: DEdge[] = [
    e("e1", "user", "order", "places · 1 — N", { startMarker: "one", marker: "zeroOrMany" }),
    e("e2", "order", "order-item", "contains · 1 — N", { startMarker: "one", marker: "oneOrMany" }),
    e("e3", "product", "order-item", "included in · 1 — N", { startMarker: "one", marker: "zeroOrMany" }),
    e("e4", "order", "payment", "paid by · 1 — 1", { startMarker: "one", marker: "one" }),
  ];
  return { nodes, edges };
}

function classLibrary(): DiagramData {
  const c = (id: string, title: string, x: number, y: number, tone: string, fields: string[], explain: string, kind = "class", subtitle = "") =>
    n(id, kind, title, x, y, { w: 260, tone, fields, subtitle, explain });
  const nodes: DNode[] = [
    c("person", "Person", 40, 30, "stone", [
      "-name: string", "-email: string", "+getContact(): string",
    ], "Abstract base for people in the library. Member and Librarian inherit from it.", "abstract", "«abstract»"),
    c("member", "Member", 40, 270, "violet", [
      "-memberId: int", "-joinedOn: date",
      "+borrow(book: Book): Loan", "+returnBook(loan: Loan): void",
    ], "Library member who borrows books. Inherits name and email from Person."),
    c("librarian", "Librarian", 40, 520, "rose", [
      "-employeeId: int", "+addBook(book: Book): void", "+issueFine(loan: Loan): Fine",
    ], "Staff member who manages the catalogue and issues fines."),
    c("book", "Book", 400, 30, "sky", [
      "-isbn: string", "-title: string", "-author: string", "-copies: int",
      "+isAvailable(): boolean",
    ], "A book title in the catalogue. Many loans can reference the same book over time."),
    c("loan", "Loan", 400, 300, "amber", [
      "-loanId: int", "-borrowedOn: date", "-dueOn: date", "-returnedOn: date",
      "+isOverdue(): boolean", "+calculateFine(): double",
    ], "One borrowing of a book by a member. Tracks due date and overdue state."),
    c("reservation", "Reservation", 400, 560, "teal", [
      "-reservedOn: date", "-status: string", "+cancel(): void",
    ], "A member's hold on a book that is currently unavailable."),
    c("catalog", "Catalog", 760, 30, "emerald", [
      "-books: Book[]", "+search(title: string): Book[]", "+addBook(book: Book): void",
    ], "The whole collection. Composition: the catalog owns its book entries."),
    c("fine", "Fine", 760, 300, "orange", [
      "-amount: double", "-paid: boolean", "+pay(): void",
    ], "Late-return charge created from an overdue loan."),
    c("notifier", "INotifier", 760, 540, "teal", [
      "+notify(member: Member, message: string): void",
    ], "Notification contract. Email and SMS senders implement this interface.", "interface", "«interface»"),
  ];
  const edges: DEdge[] = [
    e("e1", "member", "person", "Inheritance", { marker: "triangle" }),
    e("e2", "librarian", "person", "Inheritance", { marker: "triangle", labelT: 0.12 }),
    e("e3", "member", "loan", "borrows · 1 — 0..*", { marker: "none" }),
    e("e4", "book", "loan", "loaned in · 1 — 0..*", { marker: "none", labelT: 0.85 }),
    e("e5", "member", "reservation", "reserves · 1 — 0..*", { marker: "none" }),
    e("e6", "book", "reservation", "reserved · 1 — 0..*", { marker: "none", labelT: 0.85 }),
    e("e7", "book", "catalog", "Composition · * — 1", { marker: "diamond", labelT: 0.5 }),
    e("e8", "loan", "fine", "creates · 1 — 0..1", { marker: "none" }),
    e("e9", "librarian", "notifier", "Dependency · uses", { style: "dashed", labelT: 0.5 }),
  ];
  return { nodes, edges };
}

function sequenceLogin(): DiagramData {
  const p = (id: string, title: string, i: number, tone: string, explain: string, kind = "participant") =>
    n(id, kind, title, 30 + i * 195, 30, { w: 165, tone, explain });
  const nodes: DNode[] = [
    n("alt", "alt", "alt  [Credentials Valid]", 215, 300, { w: 590, h: 190, tone: "amber" }),
    p("user", "User", 0, "sky", "Person logging in from the app or browser.", "actor"),
    p("frontend", "Frontend", 1, "teal", "Login form. Collects credentials and stores the session token."),
    p("auth", "Auth Service", 2, "violet", "Verifies the password hash and issues a signed JWT token."),
    p("db", "Database", 3, "amber", "Stores users with hashed passwords. Never stores plain passwords."),
    p("email", "Email Service", 4, "rose", "Sends a login alert email for security."),
  ];
  const m = (id: string, s: string, t: string, label: string, seqY: number, dashed = false) =>
    e(id, s, t, label, { seqY, style: dashed ? "dashed" : "solid" });
  const edges: DEdge[] = [
    m("m1", "user", "frontend", "1. Enter email & password", 120),
    m("m2", "frontend", "auth", "2. POST /login", 168),
    m("m3", "auth", "db", "3. Find user by email", 216),
    m("m4", "db", "auth", "4. User + password hash", 264, true),
    m("m5", "auth", "auth", "5. Verify password (bcrypt)", 312),
    m("m6", "auth", "frontend", "6. JWT token + user profile", 360, true),
    m("m7", "frontend", "user", "7. Show dashboard", 408, true),
    m("m8", "auth", "email", "8. Send login alert", 456),
    m("m9", "email", "user", "9. New login email", 504, true),
  ];
  return { nodes, edges };
}

function flowchartPasswordReset(): DiagramData {
  const nodes: DNode[] = [
    n("start", "terminator", "Start", 420, 30, { w: 220, tone: "emerald", explain: "User taps Forgot Password on the login screen." }),
    n("input", "io", "Enter registered email", 405, 130, { w: 250, tone: "violet", explain: "User enters the email used at signup." }),
    n("exists", "decision", "Email registered?", 420, 240, { w: 220, tone: "amber", explain: "Check the database. For security, the UI shows the same message either way." }),
    n("generic", "io", "Show generic message", 760, 255, { w: 250, tone: "stone", explain: "If email exists, a reset link is on its way — prevents email enumeration." }),
    n("token", "process", "Create reset token (15 min expiry)", 380, 380, { w: 300, tone: "sky", explain: "Generate a one-time signed token and store its hash with an expiry." }),
    n("send", "subprocess", "Email reset link", 405, 490, { w: 250, tone: "teal", explain: "Send the reset link to the user's inbox." }),
    n("open", "io", "User opens link", 405, 590, { w: 250, tone: "violet", explain: "Link opens the reset form with the token." }),
    n("valid-token", "decision", "Token valid & not expired?", 395, 695, { w: 270, tone: "amber", explain: "Expired or used tokens are rejected; user requests a fresh link." }),
    n("expired", "process", "Show link expired error", 760, 715, { w: 250, tone: "rose", explain: "Ask the user to request a new reset link." }),
    n("newpass", "io", "Enter new password", 405, 835, { w: 250, tone: "violet", explain: "New password must pass the strength policy." }),
    n("strong", "decision", "Password strong enough?", 400, 935, { w: 260, tone: "amber", explain: "Minimum length and not a common password." }),
    n("update", "process", "Hash & update password, revoke sessions", 350, 1065, { w: 360, tone: "sky", explain: "Save the new hash, mark token used, and log out other sessions." }),
    n("end", "terminator", "End — login with new password", 380, 1175, { w: 300, tone: "emerald", explain: "User logs in with the new password." }),
  ];
  const edges: DEdge[] = [
    e("e1", "start", "input", ""),
    e("e2", "input", "exists", ""),
    e("e3", "exists", "generic", "No"),
    e("e4", "generic", "end", ""),
    e("e5", "exists", "token", "Yes"),
    e("e6", "token", "send", ""),
    e("e7", "send", "open", ""),
    e("e8", "open", "valid-token", ""),
    e("e9", "valid-token", "expired", "No"),
    e("e10", "expired", "input", "request again"),
    e("e11", "valid-token", "newpass", "Yes"),
    e("e12", "newpass", "strong", ""),
    e("e13", "strong", "newpass", "No — try stronger"),
    e("e14", "strong", "update", "Yes"),
    e("e15", "update", "end", ""),
  ];
  return { nodes, edges };
}

function architectureUber(): DiagramData {
  const b = (id: string, title: string, icon: string, x: number, y: number,
    tone: string, subtitle: string, explain: string, w = 170) =>
    n(id, "brand", title, x, y, { w, tone, subtitle, icon, explain });
  const svc = (id: string, title: string, icon: string, x: number, y: number,
    tone: string, subtitle: string, explain: string) =>
    n(id, "service", title, x, y, { w: 250, tone, subtitle, icon, explain });
  const nodes: DNode[] = [
    n("apigw", "boundary", "API GW", 215, 30, { w: 175, h: 900, tone: "stone" }),
    n("tripmgmt-box", "boundary", "Trip Management", 1005, 465, { w: 665, h: 300, tone: "violet" }),
    b("driver", "Driver", "driver", 25, 60, "sky", "Driver app",
      "Driver app. Sends live location and receives ride requests over WebSocket."),
    b("user", "User", "userPhone", 25, 440, "sky", "Rider app",
      "Rider app. Books rides, tracks the driver, and pays the fare."),
    b("ws", "Websocket Connection", "websocket", 228, 95, "teal", "Live updates",
      "Persistent two-way connection for live location updates and ride requests.", 150),
    b("rideq", "RideRequested", "kafka", 460, 120, "stone", "Queue",
      "Queue of ride requests waiting to be matched with a driver."),
    b("scheduler", "Scheduler Service", "scheduler", 700, 120, "amber", "Cron jobs",
      "Runs scheduled jobs, for example checking every minute for rides due now."),
    b("location", "Location Service", "location", 1030, 55, "rose", "Geo tracking",
      "Tracks driver locations and finds the nearest available drivers."),
    b("redis", "Redis", "cache", 1330, 55, "rose", "Geospatial indexes",
      "Redis with geospatial indexes. Stores live driver locations for nearest-driver search."),
    svc("matching", "Matching / Dispatch Service", "matching", 460, 330, "sky", "Driver matching",
      "Matches ride requests with the nearest available drivers and dispatches the ride."),
    svc("fare", "Fare Calculation Service", "fare", 1010, 295, "emerald", "Pricing",
      "Calculates trip fare from distance, time, and pricing configuration."),
    b("configcache", "Config Cache", "config", 1305, 280, "violet", "Settings",
      "Caches fare configuration so the fare service reads it without hitting the database.", 150),
    b("faredb", "PostgreSQL", "postgres", 1495, 280, "sky", "Fare config DB",
      "PostgreSQL database storing fare configuration: base fare, per-km and per-minute rates.", 150),
    svc("tripmgmt", "Trip Management Service", "trip", 1030, 525, "violet", "Trip lifecycle",
      "Manages the trip lifecycle: created, started, finished, and cancelled states."),
    b("tripstate", "User Trip State Cache", "cacheBolt", 1320, 500, "teal", "Live trip state",
      "Cache of each user's current trip state for fast reads during the ride.", 150),
    b("tripdb", "Trip DB", "tripdb", 1505, 555, "rose", "Column store",
      "Column-store database for trip records and analytics queries.", 150),
    svc("booking", "Scheduling & Bookings Service", "scheduler", 460, 745, "amber", "Future rides",
      "Handles rides scheduled for the future and triggers them at the right time."),
    b("scheddb", "PostgreSQL", "postgres", 770, 725, "sky", "Scheduled rides DB",
      "PostgreSQL database of scheduled rides, indexed on scheduled time."),
    b("notifyq", "Notification Queue", "queue", 1060, 815, "orange", "Priority queue",
      "Central notification queue. Any service can put a notification with priority."),
    svc("notify", "Notification Service", "notify", 1300, 805, "amber", "Push / SMS / email",
      "Sends notifications. Gets user preferences and other meta info from the user DB."),
    b("thirdparty", "3rd Party APIs", "external", 1600, 805, "stone", "Email / SMS",
      "External providers for notifications, email, and SMS delivery.", 150),
  ];
  const dsh = (id: string, s: string, t: string, label: string, labelT = 0.5) =>
    e(id, s, t, label, { style: "dashed", labelT });
  const edges: DEdge[] = [
    dsh("e1", "driver", "ws", "update Driver Location Data"),
    dsh("e2", "ws", "driver", "You have a ride request (repeat…)", 0.35),
    dsh("e3", "user", "ws", "request ride"),
    dsh("e4", "ws", "rideq", "RideRequested event"),
    dsh("e5", "rideq", "matching", "match request"),
    dsh("e6", "matching", "location", "nearest available drivers", 0.4),
    dsh("e7", "location", "redis", "geo query"),
    dsh("e8", "driver", "matching", "Driver X accepted", 0.55),
    dsh("e9", "matching", "fare", "Calculate final fare"),
    dsh("e10", "fare", "configcache", "read config"),
    dsh("e11", "configcache", "faredb", "fare config"),
    dsh("e12", "matching", "tripmgmt", "POST /createTrip", 0.45),
    dsh("e13", "tripmgmt", "tripstate", "trip state"),
    dsh("e14", "tripmgmt", "tripdb", "save trip"),
    dsh("e15", "tripmgmt", "notifyq", "Notifications to User", 0.4),
    dsh("e16", "user", "booking", "Ride Scheduled For future", 0.4),
    dsh("e17", "booking", "scheddb", "Scheduled Rides"),
    dsh("e18", "scheduler", "booking", "Cron every minute for rides scheduled time = Now", 0.5),
    dsh("e19", "driver", "tripmgmt", "PATCH /trips/{tripId} status FINISHED / START_RIDE", 0.3),
    dsh("e20", "notifyq", "notify", "send by priority"),
    dsh("e21", "notify", "thirdparty", "email / SMS"),
  ];
  return { nodes, edges, settings: { font: "hand", iconStyle: "3d" } };
}

function architectureUrlShortener(): DiagramData {
  const b = (id: string, title: string, icon: string, x: number, y: number,
    tone: string, subtitle: string, explain: string, w = 230) =>
    n(id, "brand", title, x, y, { w, tone, subtitle, icon, explain });
  const nodes: DNode[] = [
    n("b-client", "boundary", "Client", 16, 16, { w: 300, h: 620, tone: "sky" }),
    n("b-frontend", "boundary", "Frontend · Vercel", 348, 16, { w: 360, h: 620, tone: "stone" }),
    n("b-backend", "boundary", "Backend · Render", 740, 16, { w: 430, h: 620, tone: "emerald" }),
    n("b-data", "boundary", "Data", 1202, 16, { w: 400, h: 620, tone: "teal" }),
    b("client", "Client", "client", 51, 110, "sky", "Web + Mobile",
      "User pastes a long URL to shorten it, or opens a short link like short.ly/abc123."),
    b("frontend", "React Frontend", "react", 413, 110, "sky", "React + Vite SPA",
      "Shortly web app. Create, search and manage short links, and view click analytics."),
    b("vercel", "Vercel", "vercel", 413, 340, "stone", "Hosting + /api proxy",
      "Hosts the React frontend. The same-origin proxy forwards /api and /:code requests to the backend, keeping the backend URL hidden."),
    b("backend", "Node.js Backend/API", "nodejs", 840, 110, "emerald", "Node.js REST API",
      "Shortly backend modules: auth, account, links, analytics and webhooks. Handles POST /shorten and GET /:code redirect."),
    b("codegen", "Short Code Generator", "auth", 840, 320, "amber", "7-char / custom alias",
      "Creates a unique short code (for example abc123) or uses a custom alias, and checks it does not already exist."),
    b("render", "Render", "render", 840, 500, "stone", "Backend hosting · Docker",
      "Render runs the Node.js backend service in Docker."),
    b("cache", "Upstash Redis Cache", "upstash", 1287, 110, "emerald", "Hot short codes · ~300s TTL",
      "Upstash Redis cache of popular code to long URL mappings. Most redirects are served from here, very fast. Falls open to the database if Redis is down."),
    b("db", "Neon PostgreSQL", "neon", 1287, 340, "emerald", "users · links · clicks",
      "Neon PostgreSQL permanent storage: users, sessions, links, clicks and webhooks. Indexed on the short code."),
    n("note-flow", "sticky", "Redirect flow", 51, 340, { w: 230, h: 150, tone: "amber",
      fields: ["GET /abc123", "\u2192 Upstash Redis lookup", "\u2192 miss: read Neon DB", "\u2192 302 redirect"] }),
  ];
  const edges: DEdge[] = [
    e("e1", "client", "vercel", "opens Shortly · GET /:code"),
    e("e2", "vercel", "frontend", "serves React app"),
    e("e3", "frontend", "backend", "POST /shorten · analytics API"),
    e("e4", "backend", "codegen", "generate short code"),
    e("e5", "backend", "db", "save code \u2192 long URL"),
    e("e6", "backend", "cache", "1. lookup code (fast path)"),
    e("e7", "backend", "db", "2. cache miss: read DB", { style: "dashed" }),
    e("e8", "backend", "cache", "cache new mapping", { style: "dashed" }),
    e("e9", "backend", "client", "302 redirect to long URL", { style: "dashed" }),
    e("e10", "render", "backend", "runs backend", { style: "dashed" }),
  ];
  return { nodes, edges, settings: { iconStyle: "3d" } };
}

export const DIAGRAM_DATA_VERSION = 2;

export type TemplateVariant = "ecommerce" | "filesharing" | "hldexample" | "uber" | "urlshortener" | "blank";

export function templateFor(
  type: DiagramType,
  variant: TemplateVariant,
): { name: string; data: DiagramData } {
  if (variant === "blank") {
    return { name: `Untitled ${TYPE_META[type].label}`, data: { nodes: [], edges: [] } };
  }
  if (type === "architecture" && variant === "uber") {
    return { name: "Uber System Design — all basic flows", data: architectureUber() };
  }
  if (type === "architecture" && variant === "hldexample") {
    return { name: "HLD Example Diagram", data: architectureHldExample() };
  }
  if (type === "architecture" && variant === "urlshortener") {
    return { name: "Shortly — HLD Sample", data: architectureUrlShortener() };
  }
  if (type === "architecture" && variant === "filesharing") {
    return { name: "File-Sharing HLD (template)", data: architectureFileSharing() };
  }
  switch (type) {
    case "architecture":
      return { name: "E-commerce Architecture / HLD (template)", data: architectureEcommerce() };
    case "er":
      return { name: "E-commerce Orders — ER Example", data: erEcommerce() };
    case "class":
      return { name: "Library System — Class Example", data: classLibrary() };
    case "sequence":
      return { name: "Login Flow — Sequence Example", data: sequenceLogin() };
    case "flowchart":
      return { name: "Password Reset — Flowchart Example", data: flowchartPasswordReset() };
  }
}
