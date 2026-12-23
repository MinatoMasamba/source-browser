export interface Dimensions {
  x: number;
  y: number;
  width: number;
  height: number;
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface SourceCandidate {
  file: string;
  line: number | null;
  lines: [number, number] | null;
  score: number;
  reasons: string[];
  excerpt?: string;
}

export interface SourceMapping {
  framework: string;
  projectRoot?: string;
  candidates: SourceCandidate[];
  confidence: string;
  notes?: string[];
}

export interface ElementContext {
  selector: string;
  tag: string;
  id?: string | null;
  className?: string | null;
  attributes?: Record<string, string>;
  html: string;
  text?: string;
  keyStyles?: Record<string, string>;
  computedCss?: Record<string, string>;
  dimensions: Dimensions;
  parent?: {
    tag: string;
    selector: string;
    id?: string | null;
    className?: string | null;
    html?: string;
  } | null;
  ancestors?: Array<{ tag: string; selector: string; id?: string | null; className?: string | null }>;
  repeat?: {
    count: number;
    totalSiblings: number;
    stableKey: string | null;
    stable: boolean;
  };
  url?: string;
  title?: string;
  viewport?: { width: number; height: number; devicePixelRatio?: number; scrollX?: number; scrollY?: number };
  timestamp?: number;
  screenshot?: string | null;
  screenshotPath?: string | null;
  probableSource?: SourceMapping;
}

export interface SelectionPayload {
  context: ElementContext;
  elements: ElementContext[];
  count: number;
  probableSource: SourceMapping;
  screenshot?: string | null;
  screenshotPath?: string | null;
  timestamp: number;
}

export interface SkillSummary {
  id: string;
  name: string;
  description: string;
  version: string;
  category: string;
  tags: string[];
  triggers: string[];
  modes: string[];
  agents: string[];
  path: string;
  valid: boolean;
}

export interface SelectedSkill {
  skill: string;
  score: number;
  reasons: string[];
  path: string | null;
}

export interface SkillSelectionResult {
  task: string;
  selected: SelectedSkill[];
  excluded: Array<{ skill: string; score: number; reasons: string[] }>;
  nextAction: string;
}

export interface AgentSessionSummary {
  id: number;
  title: string;
  url: string;
  projectRoot?: string | null;
  tabId?: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessageAt: string | null;
  lastInstruction: string;
  lastResponse: string;
  lastAgent: string;
  lastStatus: string;
}

export interface AgentMessageRecord {
  id: number;
  sessionId: number | null;
  agent: string;
  instruction: string;
  context?: unknown;
  response: string | null;
  status: string;
  createdAt: string;
}

export interface AgentInfo {
  id: string;
  available: boolean;
  command: string;
}

export interface AgentModelInfo {
  id: string;
  provider?: string;
  model?: string;
  available?: boolean;
  status?: string;
  contextWindow?: number;
  contextWindowSource?: string;
  contextBudgetTokens?: number;
  maxOutput?: number;
  inputPricePerMillion?: number;
  outputPricePerMillion?: number;
  pricingSource?: string;
  modality?: string;
  tools?: string;
  vision?: string;
  reasoning?: string;
  structuredOutputs?: string;
  rateLimit?: string;
}

export interface AppInfo {
  projectRoot: string;
  platform: string;
  versions: { electron: string; node: string; chrome: string };
  sessionId: number | null;
  mcpPort: number | null;
}

export interface ProjectInfo {
  projectRoot: string;
  framework: string;
  defaultTestCommand: string;
}

export interface ConsoleEntry {
  level: string;
  message: string;
  lineNumber?: number | null;
  sourceId?: string | null;
  timestamp: number;
}

export interface EditRecord {
  sourceFile?: string | null;
  id?: number;
  selector: string;
  property: string;
  value: string;
  createdAt?: string;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  projectRoot?: string;
  sessionId?: number | null;
}

export interface HistoryData {
  sessions: Array<Record<string, unknown>>;
  selections: Array<{ id: number; selector?: string; tag?: string; createdAt?: string; context?: ElementContext }>;
  edits: EditRecord[];
  agentMessages: Array<Record<string, unknown>>;
  skillRuns: Array<Record<string, unknown>>;
}


export interface AgentTraceEvent {
  id: string;
  requestId?: string;
  kind: "step" | "tool" | "permission" | "task" | "reasoning" | "assistant" | "status" | "error";
  title: string;
  detail?: string;
  status?: "running" | "done" | "error" | "pending" | "info";
  timestamp: number;
  items?: Array<{ content: string; status?: string }>;
  input?: unknown;
  output?: string;
  tool?: string;
  text?: string;
}

export interface PreviewPatchPayload {
  files: string[];
  ok: boolean;
  changes?: number;
  error?: string | null;
  ts: number;
  live?: boolean;
}

export interface DesignResource {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  type: "maquette" | "template" | "composant" | "agent-skill";
  resourceKind: string;
  format: string;
  version: string;
  connectorId: string;
  sourceName: string;
  connectorStatus: "connected" | "link";
  url: string | null;
  localPath?: string;
  description: string;
  tags: string[];
  technologies: string[];
  platforms: string[];
  styles: string[];
  colors: string[];
  themes: string[];
  license: string;
  pricing: "free" | "freemium" | "paid";
  responsive: boolean;
  animations: boolean;
  codeAvailable: boolean;
  cloneCompatible: boolean;
  importable: boolean;
  availableLocally?: boolean;
  features: string[];
  code?: string;
  favorite?: boolean;
}

export interface DesignSubcategory {
  code?: string;
  id: string;
  label: string;
}

export interface DesignCategory {
  id: string;
  label: string;
  description: string;
  subcategories: DesignSubcategory[];
  resourceSubcategories: DesignFacet[];
  count: number;
}

export interface DesignConnector {
  id: string;
  name: string;
  kind: "internal" | "external";
  status: "connected" | "link";
  url: string | null;
  description: string;
  family?: string;
  access?: string;
  capabilities: Record<string, boolean>;
  resourceCount: number;
}

export interface DesignFacet {
  value: string;
  label: string;
  count: number;
}

export interface DesignFacets {
  types: DesignFacet[];
  resourceKinds: DesignFacet[];
  subcategories: DesignFacet[];
  formats: DesignFacet[];
  colors: DesignFacet[];
  technologies: DesignFacet[];
  platforms: DesignFacet[];
  styles: DesignFacet[];
  themes: DesignFacet[];
  licenses: DesignFacet[];
  pricing: DesignFacet[];
  connectorStatus: DesignFacet[];
}

export interface DesignCollection {
  id: number;
  name: string;
  description: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DesignHistoryEntry {
  id: number;
  resourceId: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface DesignCatalogQuery {
  q?: string;
  categories?: string[];
  subcategories?: string[];
  type?: string;
  types?: string[];
  resourceKinds?: string[];
  formats?: string[];
  colors?: string[];
  technologies?: string[];
  platforms?: string[];
  styles?: string[];
  themes?: string[];
  licenses?: string[];
  pricing?: string[];
  responsive?: boolean;
  animations?: boolean;
  codeAvailable?: boolean;
  cloneCompatible?: boolean;
  availableLocally?: boolean;
  importable?: boolean;
  connectorStatus?: string[];
  connectorId?: string;
  favoritesOnly?: boolean;
  collectionId?: number | null;
  sort?: string;
}

export interface DesignCatalogStats {
  resources: number;
  maquettes: number;
  templates: number;
  composants: number;
  skills: number;
  applications: number;
  sourcesConnected: number;
  sourcesLink: number;
}

export interface DesignCatalogResult {
  items: DesignResource[];
  matched: number;
  total: number;
  query: Record<string, unknown>;
  categories: DesignCategory[];
  connectors: DesignConnector[];
  facets: DesignFacets;
  stats: DesignCatalogStats;
  favoriteIds: string[];
  collections: DesignCollection[];
  history: DesignHistoryEntry[];
  imports: DesignImportEntry[];
  validated: boolean;
}

export interface DesignDetail {
  resource: DesignResource;
  connector: DesignConnector | null;
  related: DesignResource[];
  kind?: { id: string; label: string; description: string } | null;
  favoriteIds: string[];
  historyEntry?: DesignHistoryEntry | null;
}

export interface DesignSourcesResult {
  version: string;
  categories: DesignCategory[];
  connectors: DesignConnector[];
  facets: DesignFacets;
  resourceKinds: Array<{ id: string; label: string; description: string }>;
  validate: string[];
}

export interface DesignImportEntry {
  id: number;
  resourceId: string | null;
  sourceUrl: string | null;
  localPath: string | null;
  license: string | null;
  version: string | null;
  fingerprint: string | null;
  sizeBytes: number | null;
  status: string;
  createdAt: string;
}

export interface DesignImportResult {
  imported: DesignImportEntry;
  imports: DesignImportEntry[];
  history: DesignHistoryEntry[];
}

export type BottomTab = "console" | "network" | "dom" | "git" | "tests" | "skills";
export type LeftTab = "pages" | "files" | "history" | "clone" | "design" | "widgets";

export interface WidgetPropSchema {
  key: string;
  label: string;
  type: string;
  group?: string;
  options?: string[];
  required?: boolean;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  help?: string;
}

export interface WidgetDefinition {
  id: string;
  name: string;
  family: string;
  description?: string;
  props: WidgetPropSchema[];
  variants?: Record<string, unknown>;
  slots?: Array<{ id: string; label?: string }>;
  acceptsChildren?: boolean;
  allowedChildren?: string[] | null;
  events?: Array<Record<string, unknown>>;
  actions?: Array<Record<string, unknown>>;
  defaultProps?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface WidgetModel {
  id: string;
  name: string;
  widgetType: string;
  family?: string;
  description?: string;
  version: number;
  defaultProps: Record<string, unknown>;
  variants?: Record<string, unknown>;
  defaultVariant?: string;
  definition?: WidgetDefinition;
  [key: string]: unknown;
}

export interface WidgetEffect {
  id?: string;
  enabled?: boolean;
  trigger: string;
  property: string;
  effect?: string;
  intensity: number;
  duration: number;
  delay?: number;
  easing?: string;
  repeat?: string | number;
  returnToInitial?: boolean;
}

export interface WidgetInstance {
  id: string;
  modelId: string;
  name: string;
  variant?: string;
  props: Record<string, unknown>;
  events?: Array<Record<string, unknown>>;
  effects?: WidgetEffect[];
  children?: WidgetInstance[];
  state?: Record<string, unknown>;
  slot?: string;
  parentId?: string | null;
  childCount?: number;
  model?: WidgetModel | null;
  [key: string]: unknown;
}

export interface WidgetPlacement {
  id: string;
  instanceId: string;
  instanceName?: string;
  status: string;
  message?: string | null;
  position: string;
  requestedPosition?: string;
  slot?: string | null;
  scope?: string | null;
  framework?: string;
  target?: Record<string, any>;
  source?: Record<string, any>;
  preview?: { html?: string; css?: string; js?: string; block?: string };
  choices?: Array<{ id: string; label: string; available: boolean; reason?: string }>;
  warnings?: string[];
  insertion?: Record<string, any> | null;
  verification?: Record<string, any> | null;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

export interface WidgetState {
  registryVersion?: string;
  families?: Array<{ id: string; label: string; count: number }>;
  definitions: WidgetDefinition[];
  models: WidgetModel[];
  instances: WidgetInstance[];
  instanceTree?: Array<Record<string, any>>;
  presets: Array<Record<string, any>>;
  placements: WidgetPlacement[];
  history: Array<Record<string, any>>;
  validation: string[];
  projectRoot?: string;
  framework?: string;
  actions?: { framework: string; actions: Array<Record<string, any>>; targets?: string[] };
  selection?: SelectionPayload | null;
}

export interface WidgetCodeResult {
  target: string;
  files: Array<{ name: string; language: string; content: string }>;
  html?: string;
  css?: string;
  js?: string;
  block?: string;
  document?: string | null;
  warnings?: string[];
  [key: string]: unknown;
}

export interface WidgetPlacementResult {
  placement: WidgetPlacement;
  domPreview?: Record<string, any>;
  state: WidgetState;
  verification?: Record<string, any>;
  screenshot?: Record<string, any> | null;
  reloaded?: boolean;
  removed?: boolean;
  file?: string;
  [key: string]: unknown;
}
