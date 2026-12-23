import type {
  AgentInfo,
  AgentModelInfo,
  AgentTraceEvent,
  AppInfo,
  ConsoleEntry,
  DesignCatalogQuery,
  DesignCatalogResult,
  DesignCollection,
  DesignDetail,
  DesignHistoryEntry,
  DesignImportEntry,
  DesignImportResult,
  DesignSourcesResult,
  EditRecord,
  ElementContext,
  HistoryData,
  PreviewPatchPayload,
  ProjectInfo,
  SelectionPayload,
  SkillSelectionResult,
  SkillSummary,
  SourceMapping,
  WidgetCodeResult,
  WidgetPlacement,
  WidgetPlacementResult,
  WidgetState,
} from "./types";

export interface SourceBrowserApi {
  startUrl: string;
  appInfo(): Promise<AppInfo>;
  chooseProject(): Promise<{ canceled: boolean; entryUrl?: string; projectRoot?: string; framework?: string; sessionId?: number; sessions?: AgentSessionSummary[]; files?: string[]; defaultTestCommand?: string; project?: ProjectInfo }>;
  projectDefaultRoot(): Promise<{ projectsRoot: string }>;
  projectPickDirectory(payload?: { defaultPath?: string }): Promise<{ canceled: boolean; path: string | null }>;
  createProject(payload: { name: string; template: string; parentDir?: string; tabId?: string | null }): Promise<{
    canceled: boolean;
    created?: boolean;
    name?: string;
    template?: string;
    entryUrl?: string;
    projectRoot: string;
    framework: string;
    defaultTestCommand: string;
    files: string[];
    sessionId: number;
    sessions: AgentSessionSummary[];
    project: ProjectInfo;
  }>;
  switchProject(payload: { projectRoot: string }): Promise<{ canceled: boolean; projectRoot: string; framework: string; defaultTestCommand: string; files: string[]; project: ProjectInfo }>;
  detectProject(): Promise<ProjectInfo>;
  projectFiles(): Promise<{ projectRoot: string; files: string[] }>;
  pickFiles(): Promise<{ canceled: boolean; filePaths: string[] }>;
  attachWebview(id: number): Promise<{ ok: boolean }>;
  setActiveWebview(id: number): Promise<{ ok: boolean }>;
  inspectEnable(): Promise<{ enabled: boolean }>;
  inspectDisable(): Promise<{ enabled: boolean }>;
  getSelection(): Promise<SelectionPayload | null>;
  clearSelection(): Promise<{ ok: boolean }>;
  reloadPage(): Promise<{ ok: boolean }>;
  applyStyle(payload: { selector: string; property: string; value: string }): Promise<{ ok: boolean; edit: EditRecord }>;
  findSource(payload: { context?: ElementContext; framework?: string; limit?: number }): Promise<SourceMapping>;
  skillsList(): Promise<{ skillsDir: string; count: number; skills: SkillSummary[] }>;
  skillsSelect(query: {
    task: string;
    mode?: string;
    framework?: string;
    agent?: string;
    selection?: boolean;
    hasDiff?: boolean;
    limit?: number;
  }): Promise<SkillSelectionResult>;
  skillsShow(id: string): Promise<{ id: string; content: string }>;
  designCatalog(query?: DesignCatalogQuery): Promise<DesignCatalogResult>;
  designGet(payload: { id: string; record?: boolean }): Promise<DesignDetail>;
  designSources(): Promise<DesignSourcesResult>;
  designToggleFavorite(resourceId: string): Promise<{ resourceId: string; favorited: boolean; favoriteIds: string[] }>;
  designCollections(): Promise<{ collections: DesignCollection[]; history: DesignHistoryEntry[]; favoriteIds: string[] }>;
  designCollectionCreate(payload: { name: string; description?: string }): Promise<{ collection: DesignCollection; collections: DesignCollection[] }>;
  designCollectionAdd(payload: { collectionId: number; resourceId: string }): Promise<{ ok: boolean; collections: DesignCollection[] }>;
  designCollectionRemove(payload: { collectionId: number; resourceId: string }): Promise<{ ok: boolean; removed: boolean; collections: DesignCollection[] }>;
  designCollectionDelete(collectionId: number): Promise<{ ok: boolean; removed: boolean; collections: DesignCollection[] }>;
  designHistory(limit?: number): Promise<{ history: DesignHistoryEntry[]; imports?: DesignImportEntry[] }>;
  designPrompt(payload: { resourceIds: string[]; instruction?: string }): Promise<{ prompt: string; count: number; ids: string[] }>;
  designRecord(payload: { resourceId?: string | null; action: string; metadata?: Record<string, unknown> | null }): Promise<DesignHistoryEntry>;
  designImport(payload: { resourceId: string }): Promise<DesignImportResult>;
  gitDiff(payload?: { file?: string }): Promise<{ projectRoot: string; status: string; diff: string; error?: string }>;
  runTests(payload: { command: string; requestId: string }): Promise<{ ok: boolean; code: number; stdout: string; stderr: string }>;
  agentList(): Promise<{ agents: AgentInfo[]; defaultAgent: string }>;
  agentSessions(): Promise<{ sessions: AgentSessionSummary[]; currentSessionId: number | null }>;
  agentSessionNew(payload?: { title?: string; url?: string; tabId?: string | null }): Promise<{ sessions: AgentSessionSummary[]; currentSessionId: number | null; sessionId: number; projectRoot?: string; messages: AgentMessageRecord[] }>;
  bindPreview(sessionId: number): Promise<string>;
  agentSessionSelect(sessionId: number): Promise<{ sessions: AgentSessionSummary[]; currentSessionId: number | null; sessionId: number; title?: string; url?: string; tabId?: string | null; projectRoot?: string | null; missingProject?: boolean; edits: EditRecord[]; messages: AgentMessageRecord[] }>;
  agentSetDefault(agent: string): Promise<{ agent: string }>;
  agentModels(agent: string): Promise<{ agent: string; models: string[]; details?: Record<string, AgentModelInfo>; selected: string }>;
  agentSetModel(agent: string, model: string): Promise<{ agent: string; model: string }>;
  agentSend(payload: {
    agent: string;
    instruction: string;
    context: ElementContext | null;
    elements?: ElementContext[];
    skills: Array<{ skill: string; reason?: string }>;
    files?: string[];
    visualEdits?: EditRecord[];
    model?: string;
    mode: string;
    requestId: string;
    designContext?: string;
  }): Promise<{ ok: boolean; code: number; stdout: string; stderr: string; canceled?: boolean; timedOut?: boolean }>;
  agentCancel(requestId: string): Promise<{ ok: boolean; reason?: string; requestId?: string }>;
  windowControl(action: "minimize" | "maximize" | "close" | "fullscreen"): Promise<{ ok: boolean; reason?: string }>;
  editCommand(action: "undo" | "redo" | "cut" | "copy" | "paste" | "selectAll"): Promise<{ ok: boolean; reason?: string }>;
  readDataUrl(filePath: string): Promise<{ ok: boolean; mime: string; dataUrl: string }>;
  history(): Promise<HistoryData>;
  openExternal(url: string): Promise<{ ok: boolean }>;
  widgetBootstrap(): Promise<WidgetState>;
  widgetActions(): Promise<{ framework: string; actions: Array<Record<string, any>> }>;
  widgetDescribe(payload: { text: string }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetInstruction(payload: { instanceId: string; text: string }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetModelSave(payload: Record<string, any>): Promise<{ model: Record<string, any>; state: WidgetState }>;
  widgetModelDelete(payload: { modelId: string; force?: boolean }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetModelImpact(payload: { instanceId: string }): Promise<Record<string, any>>;
  widgetInstanceCreate(payload: Record<string, any>): Promise<{ instance: Record<string, any>; state: WidgetState }>;
  widgetInstanceUpdate(payload: Record<string, any>): Promise<Record<string, any> & { state: WidgetState }>;
  widgetInstanceDelete(payload: { instanceId: string }): Promise<{ ok: boolean; state: WidgetState }>;
  widgetInstanceDuplicate(payload: { instanceId: string }): Promise<{ instance: Record<string, any>; state: WidgetState }>;
  widgetInstanceVariant(payload: { instanceId: string; name?: string | null }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetChildAdd(payload: { parentId: string; spec: Record<string, any> }): Promise<{ child: Record<string, any>; state: WidgetState }>;
  widgetChildRemove(payload: { parentId: string; childId: string }): Promise<{ ok: boolean; state: WidgetState }>;
  widgetChildReorder(payload: { parentId: string; slot: string; orderedIds: string[] }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetEffectApply(payload: { instanceId: string; effect: Record<string, any>; presetId?: string | null }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetEffectRemove(payload: { instanceId: string; effectId: string }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetPresetSave(payload: { name: string; effect: Record<string, any> }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetPresetDelete(payload: { presetId: string }): Promise<Record<string, any> & { state: WidgetState }>;
  widgetCode(payload: { instanceId: string; target?: string; options?: Record<string, any> }): Promise<WidgetCodeResult>;
  widgetPlacementPreview(payload: Record<string, any>): Promise<WidgetPlacementResult>;
  widgetPlacementReposition(payload: Record<string, any>): Promise<WidgetPlacementResult>;
  widgetPlacementClear(payload: { placementId?: string | null }): Promise<{ ok: boolean; state: WidgetState }>;
  widgetPlacementCommit(payload: { placementId: string }): Promise<WidgetPlacementResult>;
  widgetPlacementUndo(payload: { placementId: string }): Promise<WidgetPlacementResult>;
  widgetPlacementList(): Promise<WidgetPlacement[]>;
  inspectSelect(payload: { selector: string; additive?: boolean }): Promise<{ ok: boolean }>;
  onSelection(callback: (payload: SelectionPayload | null) => void): () => void;
  onInspectMode(callback: (payload: { enabled: boolean; reason?: string }) => void): () => void;
  onConsoleMessage(callback: (entry: ConsoleEntry) => void): () => void;
  onEditsUpdate(callback: (edits: EditRecord[]) => void): () => void;
  onAgentOutput(callback: (payload: { requestId: string; stream: string; text: string; command?: string; agent?: string; model?: string; mode?: string; projectRoot?: string; skills?: number }) => void): () => void;
  onAgentDone(callback: (payload: { requestId: string; ok: boolean; code: number; timedOut?: boolean; canceled?: boolean }) => void): () => void;
  onAgentTrace(callback: (payload: { requestId: string; event: AgentTraceEvent }) => void): () => void;
  onPreviewPatched(callback: (payload: PreviewPatchPayload) => void): () => void;
  onTestsOutput(callback: (payload: { requestId: string; stream: string; text: string }) => void): () => void;
  onTestsDone(callback: (payload: { requestId: string; ok: boolean; code: number }) => void): () => void;
}

declare global {
  interface Window {
    sourceBrowser: SourceBrowserApi;
  }
}
