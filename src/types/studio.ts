export type StudioTab =
  | 'ai'
  | 'design'
  | 'live'
  | 'database'
  | 'sdk';

export type WidgetType =
  | 'header'
  | 'hero_banner'
  | 'button'
  | 'text_block'
  | 'input_field'
  | 'db_list'
  | 'tik_feed'
  | 'live_stage'
  | 'game_hud'
  | 'live_chat'
  | 'gift_bar'
  | 'metrics_row';

export interface UIWidget {
  id: string;
  type: WidgetType;
  label: string;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  imageUrl?: string;
  actionFlowId?: string;
  boundTableId?: string;
  placeholder?: string;
  variant?: 'primary' | 'secondary' | 'outline';
  visible: boolean;
}

export interface AppScreen {
  id: string;
  name: string;
  route: string;
  backgroundStyle: 'dark' | 'midnight' | 'light';
  widgets: UIWidget[];
}

export type BlockTriggerType =
  | 'on_button_tap'
  | 'on_screen_load'
  | 'on_live_start'
  | 'on_gift_received'
  | 'on_db_record_added'
  | 'on_gamepad_press';

export type BlockActionType =
  | 'navigate_screen'
  | 'show_toast'
  | 'insert_db_row'
  | 'send_gift_effect'
  | 'toggle_live_broadcast'
  | 'call_ndk_native'
  | 'increment_metric';

export interface LogicAction {
  id: string;
  type: BlockActionType;
  targetScreenId?: string;
  message?: string;
  tableId?: string;
  giftName?: string;
  ndkFunction?: string;
  metricKey?: string;
  delta?: number;
}

export interface LogicFlow {
  id: string;
  name: string;
  enabled: boolean;
  trigger: BlockTriggerType;
  triggerSourceLabel: string;
  conditionLabel?: string;
  actions: LogicAction[];
}

export type ColumnType = 'texto' | 'numero' | 'booleano' | 'imagen' | 'fecha';

export interface DatabaseColumn {
  id: string;
  name: string;
  type: ColumnType;
  required?: boolean;
}

export interface DatabaseRow {
  id: string;
  values: Record<string, string | number | boolean>;
}

export interface DatabaseTable {
  id: string;
  name: string;
  description: string;
  columns: DatabaseColumn[];
  rows: DatabaseRow[];
}

export type LiveBroadcastMode = 'tiktok_feed' | 'game_live' | 'pk_battle';

export interface LiveFeedClip {
  id: string;
  creator: string;
  handle: string;
  title: string;
  gameOrCategory: string;
  likes: number;
  comments: number;
  shares: number;
  imageUrl: string;
  avatarUrl: string;
  isLive: boolean;
  viewers: number;
}

export interface LiveGiftItem {
  id: string;
  name: string;
  coins: number;
  accent: string;
}

export interface LiveStudioConfig {
  mode: LiveBroadcastMode;
  streamTitle: string;
  activeGameTitle: string;
  protocol: 'WebRTC Ultra-Baja Latencia' | 'RTMP / SRT Pro' | 'HLS Adaptativo';
  resolution: '1080p 60fps' | '720p 60fps' | '1440p 120fps';
  bitrateKbps: number;
  enableGifts: boolean;
  enableLiveChat: boolean;
  enableGameHud: boolean;
  enableFaceCamOverlay: boolean;
  enablePkSplit: boolean;
  isBroadcasting: boolean;
  clips: LiveFeedClip[];
  gifts: LiveGiftItem[];
}

export interface AndroidPermissionItem {
  id: string;
  name: string;
  description: string;
  category: 'Hardware' | 'Streaming' | 'Red y Datos' | 'Sistema';
  enabled: boolean;
}

export interface AndroidSdkConfig {
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  buildTools: string;
  uiFramework: 'Jetpack Compose' | 'XML Material 3';
  gradleDsl: 'Kotlin DSL (.kts)' | 'Groovy (.gradle)';
  modules: {
    cameraX: boolean;
    media3ExoPlayer: boolean;
    roomDatabase: boolean;
    webrtcNative: boolean;
    playBilling: boolean;
    workManager: boolean;
    vulkanGameSdk: boolean;
    bluetoothLe: boolean;
  };
  permissions: AndroidPermissionItem[];
}

export interface AndroidNdkConfig {
  enabled: boolean;
  ndkVersion: string;
  cmakeVersion: string;
  cppStandard: 'C++20' | 'C++23' | 'C++17';
  graphicsApi: 'Vulkan 1.3' | 'OpenGL ES 3.2';
  audioEngine: 'Oboe C++ Baja Latencia' | 'AAudio Nativo';
  abis: {
    'arm64-v8a': boolean;
    'armeabi-v7a': boolean;
    'x86_64': boolean;
    x86: boolean;
  };
  optimizationLevel: '-O3 Rendimiento Máximo' | '-O2 Equilibrado' | '-Os Tamaño Reducido';
  jniExports: string[];
}

export type TargetLanguage = 'kotlin' | 'cpp_ndk' | 'csharp' | 'dart';

export interface AppProject {
  id: string;
  name: string;
  packageName: string;
  category: string;
  updatedAt: string;
  screens: AppScreen[];
  activeScreenId: string;
  logicFlows: LogicFlow[];
  databaseTables: DatabaseTable[];
  liveConfig: LiveStudioConfig;
  sdkConfig: AndroidSdkConfig;
  ndkConfig: AndroidNdkConfig;
  enabledLanguages: Record<TargetLanguage, boolean>;
}
