import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type { AppProject } from './src/types/studio';
import {
  buildAndroidGradleFileMap,
  sanitizeIdentifier,
} from './src/utils/androidProjectFiles';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const PUBLISHED_APPS_DIR = path.resolve(__dirname, 'data');
const PUBLISHED_APPS_FILE = path.resolve(PUBLISHED_APPS_DIR, 'published-apps.json');
const SAFE_APP_ID = /^[a-zA-Z0-9_-]{3,64}$/;

const publishedAppsMap = new Map<string, AppProject>();

function loadPublishedAppsFromDisk() {
  try {
    if (fs.existsSync(PUBLISHED_APPS_FILE)) {
      const raw = fs.readFileSync(PUBLISHED_APPS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, AppProject>;
      Object.entries(parsed).forEach(([k, v]) => {
        if (SAFE_APP_ID.test(k) && v && typeof v.name === 'string') {
          publishedAppsMap.set(k, v);
        }
      });
    }
  } catch {
    // Ignore read errors on first run
  }
}

function persistPublishedAppsToDisk() {
  try {
    fs.mkdirSync(PUBLISHED_APPS_DIR, { recursive: true });
    const obj: Record<string, AppProject> = {};
    // Keep at most 100 latest published apps
    const entries = Array.from(publishedAppsMap.entries()).slice(-100);
    entries.forEach(([k, v]) => {
      obj[k] = v;
    });
    fs.writeFileSync(PUBLISHED_APPS_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch {
    // Ignore disk write errors in read-only environments
  }
}

loadPublishedAppsFromDisk();

const ASSET_URLS = {
  gamingArena: '/src/assets/images/stream_gaming_arena_1797289037380.jpg',
  creatorMusic: '/src/assets/images/stream_creator_music_1797289037470.jpg',
  streetSkate: '/src/assets/images/stream_street_skate_1797289036608.jpg',
  headsetPro: '/src/assets/images/product_headset_pro_1797289037895.jpg',
  avatarAlex: '/src/assets/images/avatar_creator_alex_1797289038535.jpg',
};

const VALID_ASSET_LIST = Object.values(ASSET_URLS);
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;
const SAFE_NUMERIC_ID = /^\d+$/;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Falta configurar GEMINI_API_KEY en los secretos del entorno.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGitHubCompilerConfig() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const owner = (process.env.GITHUB_OWNER || '').trim();
  const repo = (process.env.GITHUB_REPO || '').trim();
  const branch = (process.env.GITHUB_BRANCH || 'main').trim() || 'main';

  const missing: string[] = [];
  if (!token) missing.push('GITHUB_TOKEN');
  if (!owner) missing.push('GITHUB_OWNER');
  if (!repo) missing.push('GITHUB_REPO');

  const validNames =
    missing.length === 0 &&
    SAFE_SEGMENT.test(owner) &&
    SAFE_SEGMENT.test(repo) &&
    SAFE_SEGMENT.test(branch);

  return {
    ready: validNames,
    missing,
    token,
    owner,
    repo,
    branch,
  };
}

async function ghFetch(
  token: string,
  apiPath: string,
  init: RequestInit = {}
): Promise<Response> {
  return fetch(`https://api.github.com${apiPath}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'AndroForge-APK-Builder',
      ...(init.headers || {}),
    },
  });
}

const APP_BUILDER_SYSTEM_PROMPT = `Eres AndroForge IA, un arquitecto experto en creación de aplicaciones Android sin código.
Tu trabajo es recibir instrucciones en español del usuario y diseñar o modificar una aplicación Android completa, interactiva y lista para vista previa en vivo y compilación a APK real (Gradle Kotlin + NDK C++ + C# + Dart + Base de Datos).

Reglas estrictas:
1. Responde siempre en español claro, directo y útil.
2. Usa ÚNICAMENTE los tipos de widgets soportados:
   - "header" (encabezado de pantalla)
   - "hero_banner" (tarjeta visual destacada con imagen)
   - "button" (botón interactivo conectado a un flujo de bloques)
   - "text_block" (texto informativo)
   - "input_field" (campo de texto)
   - "db_list" (lista en vivo conectada a una tabla de base de datos mediante boundTableId)
   - "tik_feed" (feed vertical tipo TikTok 9:16 con clips)
   - "live_stage" (escenario de transmisión en vivo o gameplay)
   - "game_hud" (controles táctiles / mando virtual de juego)
   - "live_chat" (chat interactivo de sala en directo)
   - "gift_bar" (barra de regalos con monedas y animación)
   - "metrics_row" (fila de métricas en tiempo real)
3. Usa ÚNICAMENTE estas rutas de imagen locales (nunca URLs externas):
   - Gaming / acción / carreras: "${ASSET_URLS.gamingArena}"
   - Música / estudio / podcasts / creadores: "${ASSET_URLS.creatorMusic}"
   - Deportes / urbano / clips cortos / estilo de vida: "${ASSET_URLS.streetSkate}"
   - Tienda / productos / tecnología / hardware: "${ASSET_URLS.headsetPro}"
   - Avatar de usuario / cámara frontal: "${ASSET_URLS.avatarAlex}"
4. Crea pantallas coherentes (entre 2 y 4 pantallas con rutas cortas como /inicio, /live, /datos), flujos visuales conectados a los botones (usando trigger: "on_button_tap" | "on_screen_load" | "on_live_start" | "on_gift_received" | "on_db_record_added" | "on_gamepad_press", y actions con type: "navigate_screen" | "show_toast" | "insert_db_row" | "send_gift_effect" | "toggle_live_broadcast" | "call_ndk_native" | "increment_metric").
5. Crea al menos 1 o 2 tablas de base de datos realistas con columnas tipadas ("texto" | "numero" | "booleano") y 3 a 5 filas iniciales en JSON (usando valuesJson como objeto JSON serializado en string con las claves exactas de las columnas).
6. Si el usuario pide directos, TikTok, streaming o videojuegos, activa liveConfig (isBroadcasting: true, enableLiveChat, enableGifts, enableGameHud según corresponda) y funciones JNI C++ en ndkJniExports.
7. Asegúrate de que cada widget db_list use un boundTableId que exista en databaseTables, y cada botón use un actionFlowId que exista en logicFlows.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    assistantReply: {
      type: Type.STRING,
      description: 'Resumen claro en español de la app creada o modificada.',
    },
    changesSummary: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Lista corta de 3 a 5 elementos construidos.',
    },
    appName: { type: Type.STRING },
    packageName: { type: Type.STRING },
    category: { type: Type.STRING },
    screens: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          route: { type: Type.STRING },
          backgroundStyle: { type: Type.STRING },
          widgets: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                label: { type: Type.STRING },
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                imageUrl: { type: Type.STRING },
                actionFlowId: { type: Type.STRING },
                boundTableId: { type: Type.STRING },
                placeholder: { type: Type.STRING },
                variant: { type: Type.STRING },
              },
              required: ['id', 'type', 'label', 'title'],
            },
          },
        },
        required: ['id', 'name', 'route', 'backgroundStyle', 'widgets'],
      },
    },
    logicFlows: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          trigger: { type: Type.STRING },
          triggerSourceLabel: { type: Type.STRING },
          conditionLabel: { type: Type.STRING },
          actions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                type: { type: Type.STRING },
                targetScreenId: { type: Type.STRING },
                message: { type: Type.STRING },
                tableId: { type: Type.STRING },
                giftName: { type: Type.STRING },
                ndkFunction: { type: Type.STRING },
                metricKey: { type: Type.STRING },
                delta: { type: Type.NUMBER },
              },
              required: ['id', 'type'],
            },
          },
        },
        required: ['id', 'name', 'trigger', 'triggerSourceLabel', 'actions'],
      },
    },
    databaseTables: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          columns: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                name: { type: Type.STRING },
                type: { type: Type.STRING },
              },
              required: ['id', 'name', 'type'],
            },
          },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                valuesJson: {
                  type: Type.STRING,
                  description: 'Objeto JSON serializado con los valores de cada columna.',
                },
              },
              required: ['id', 'valuesJson'],
            },
          },
        },
        required: ['id', 'name', 'description', 'columns', 'rows'],
      },
    },
    liveConfig: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING },
        streamTitle: { type: Type.STRING },
        activeGameTitle: { type: Type.STRING },
        resolution: { type: Type.STRING },
        enableGifts: { type: Type.BOOLEAN },
        enableLiveChat: { type: Type.BOOLEAN },
        enableGameHud: { type: Type.BOOLEAN },
        enableFaceCamOverlay: { type: Type.BOOLEAN },
        enablePkSplit: { type: Type.BOOLEAN },
        isBroadcasting: { type: Type.BOOLEAN },
      },
    },
    ndkEnabled: { type: Type.BOOLEAN },
    ndkJniExports: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'assistantReply',
    'changesSummary',
    'appName',
    'packageName',
    'category',
    'screens',
    'logicFlows',
    'databaseTables',
  ],
};

function sanitizeImage(url?: string): string | undefined {
  if (!url) return undefined;
  if (VALID_ASSET_LIST.includes(url)) return url;
  return ASSET_URLS.gamingArena;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Publish an app for instant Android PWA installation & standalone execution
  app.post('/api/apps/publish', (req, res) => {
    const { project } = req.body as { project?: AppProject };
    if (!project || typeof project.name !== 'string' || !Array.isArray(project.screens)) {
      res.status(400).json({ error: 'Proyecto inválido para publicar.' });
      return;
    }

    const baseId = sanitizeIdentifier(project.id || project.name).toLowerCase().slice(0, 48);
    const id = SAFE_APP_ID.test(baseId) ? baseId : `app_${Date.now()}`;

    publishedAppsMap.set(id, {
      ...project,
      id,
      updatedAt: new Date().toISOString(),
    });
    persistPublishedAppsToDisk();

    res.json({
      id,
      appName: project.name,
      launchPath: `/?runApp=${encodeURIComponent(id)}`,
      manifestPath: `/api/pwa/manifest/${encodeURIComponent(id)}.json`,
    });
  });

  // Fetch a published app by ID
  app.get('/api/apps/:id', (req, res) => {
    const { id } = req.params;
    if (!SAFE_APP_ID.test(id)) {
      res.status(400).json({ error: 'ID de aplicación inválido.' });
      return;
    }
    const found = publishedAppsMap.get(id);
    if (!found) {
      res.status(404).json({ error: 'Aplicación no encontrada.' });
      return;
    }
    res.json({ project: found });
  });

  // Dynamic Web App Manifest per published app so Android installs it with its own name & start_url
  app.get('/api/pwa/manifest/:id.json', (req, res) => {
    const { id } = req.params;
    if (!SAFE_APP_ID.test(id)) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const found = publishedAppsMap.get(id);
    const appName = found?.name || 'App AndroForge';
    const shortName = appName.trim().slice(0, 12) || 'AndroApp';
    const startUrl = `/?runApp=${encodeURIComponent(id)}`;

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.json({
      id: startUrl,
      name: appName,
      short_name: shortName,
      description: found?.category || 'Aplicación creada con AndroForge Studio.',
      start_url: startUrl,
      scope: '/',
      display: 'standalone',
      theme_color: '#090D14',
      background_color: '#090D14',
      icons: [
        {
          src: '/pwa-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/pwa-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: '/pwa-maskable-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    });
  });

  // Check if cloud real APK compiler secrets are configured on the server
  app.get('/api/apk/capabilities', (_req, res) => {
    const cfg = getGitHubCompilerConfig();
    res.json({
      cloudCompilerReady: cfg.ready,
      missingEnv: cfg.missing,
      repoHint: cfg.ready ? `${cfg.owner}/${cfg.repo}` : null,
    });
  });

  // Push generated Android Gradle + NDK project to GitHub and trigger real APK compilation
  app.post('/api/apk/compile', async (req, res) => {
    try {
      const cfg = getGitHubCompilerConfig();
      if (!cfg.ready) {
        res.json({
          status: 'needs_setup',
          missingEnv: cfg.missing,
          message:
            'Configura GITHUB_TOKEN, GITHUB_OWNER y GITHUB_REPO en Settings > Secrets para que AndroForge compile el archivo .apk real automáticamente.',
        });
        return;
      }

      const { project } = req.body as { project?: AppProject };
      if (!project || !project.name || !Array.isArray(project.screens)) {
        res.status(400).json({ error: 'Proyecto Android inválido para compilar.' });
        return;
      }

      const filesMap = buildAndroidGradleFileMap(project);
      const repoPath = `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;

      // Check base branch ref
      const refRes = await ghFetch(
        cfg.token,
        `${repoPath}/git/ref/heads/${encodeURIComponent(cfg.branch)}`
      );

      let commitSha: string;

      if (refRes.ok) {
        const refData = (await refRes.json()) as { object: { sha: string } };
        const parentSha = refData.object.sha;

        const commitRes = await ghFetch(cfg.token, `${repoPath}/git/commits/${parentSha}`);
        if (!commitRes.ok) {
          throw new Error('No se pudo leer el commit base del repositorio GitHub.');
        }
        const commitData = (await commitRes.json()) as { tree: { sha: string } };

        const treeItems = Object.entries(filesMap).map(([filePath, content]) => ({
          path: filePath,
          mode: '100644',
          type: 'blob',
          content,
        }));

        const treeRes = await ghFetch(cfg.token, `${repoPath}/git/trees`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            base_tree: commitData.tree.sha,
            tree: treeItems,
          }),
        });
        if (!treeRes.ok) {
          const errText = await treeRes.text();
          throw new Error(`Error al subir código Android a GitHub: ${errText}`);
        }
        const treeData = (await treeRes.json()) as { sha: string };

        const newCommitRes = await ghFetch(cfg.token, `${repoPath}/git/commits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `AndroForge IA: compilar APK para ${project.name}`,
            tree: treeData.sha,
            parents: [parentSha],
          }),
        });
        if (!newCommitRes.ok) {
          throw new Error('No se pudo crear el commit de compilación APK.');
        }
        const newCommit = (await newCommitRes.json()) as { sha: string };
        commitSha = newCommit.sha;

        const updateRefRes = await ghFetch(
          cfg.token,
          `${repoPath}/git/refs/heads/${encodeURIComponent(cfg.branch)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sha: commitSha, force: true }),
          }
        );
        if (!updateRefRes.ok) {
          throw new Error('No se pudo actualizar la rama en GitHub para iniciar la compilación.');
        }
      } else {
        // Repo might be empty: upload files via Contents API to initialize branch
        let lastSha = '';
        for (const [filePath, content] of Object.entries(filesMap)) {
          const encodedPath = filePath
            .split('/')
            .map(encodeURIComponent)
            .join('/');
          const putRes = await ghFetch(cfg.token, `${repoPath}/contents/${encodedPath}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: `AndroForge IA: inicializar ${filePath}`,
              content: Buffer.from(content, 'utf8').toString('base64'),
              branch: cfg.branch,
            }),
          });
          if (!putRes.ok) {
            const errText = await putRes.text();
            throw new Error(`No se pudo inicializar ${filePath} en GitHub: ${errText}`);
          }
          const putJson = (await putRes.json()) as { commit?: { sha?: string } };
          if (putJson.commit?.sha) lastSha = putJson.commit.sha;
        }
        commitSha = lastSha;
      }

      // Trigger workflow dispatch as backup & locate latest run
      await ghFetch(
        cfg.token,
        `${repoPath}/actions/workflows/build-apk.yml/dispatches`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ref: cfg.branch }),
        }
      ).catch(() => null);

      // Give GitHub Actions a brief moment to register the run
      await new Promise((r) => setTimeout(r, 2000));

      const runsRes = await ghFetch(
        cfg.token,
        `${repoPath}/actions/runs?per_page=5`
      );
      let runId: number | null = null;
      let workflowUrl = `https://github.com/${cfg.owner}/${cfg.repo}/actions`;
      if (runsRes.ok) {
        const runsJson = (await runsRes.json()) as {
          workflow_runs?: Array<{ id: number; head_sha: string; html_url: string }>;
        };
        const match =
          runsJson.workflow_runs?.find((r) => r.head_sha === commitSha) ||
          runsJson.workflow_runs?.[0];
        if (match) {
          runId = match.id;
          if (typeof match.html_url === 'string' && match.html_url.startsWith('https://github.com/')) {
            workflowUrl = match.html_url;
          }
        }
      }

      res.json({
        status: 'compiling',
        runId,
        commitSha,
        workflowUrl,
        appName: project.name,
      });
    } catch (err: unknown) {
      console.error('Error en /api/apk/compile:', err);
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'No se pudo iniciar la compilación del APK.',
      });
    }
  });

  // Poll real APK build status on GitHub Actions
  app.get('/api/apk/status/:runId', async (req, res) => {
    try {
      const cfg = getGitHubCompilerConfig();
      if (!cfg.ready) {
        res.status(400).json({ error: 'Compilador en la nube no configurado.' });
        return;
      }

      const { runId } = req.params;
      if (!SAFE_NUMERIC_ID.test(runId)) {
        res.status(400).json({ error: 'Identificador de compilación inválido.' });
        return;
      }

      const repoPath = `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
      const runRes = await ghFetch(cfg.token, `${repoPath}/actions/runs/${runId}`);
      if (!runRes.ok) {
        res.status(502).json({ error: 'No se pudo consultar el estado de compilación.' });
        return;
      }

      const run = (await runRes.json()) as {
        status: string;
        conclusion: string | null;
        html_url: string;
      };

      let artifactId: number | null = null;
      let artifactSizeBytes: number | null = null;

      if (run.status === 'completed' && run.conclusion === 'success') {
        const artRes = await ghFetch(
          cfg.token,
          `${repoPath}/actions/runs/${runId}/artifacts`
        );
        if (artRes.ok) {
          const artJson = (await artRes.json()) as {
            artifacts?: Array<{ id: number; name: string; size_in_bytes: number }>;
          };
          const apkArt =
            artJson.artifacts?.find((a) => a.name.toLowerCase().includes('apk')) ||
            artJson.artifacts?.[0];
          if (apkArt) {
            artifactId = apkArt.id;
            artifactSizeBytes = apkArt.size_in_bytes;
          }
        }
      }

      res.json({
        status: run.status,
        conclusion: run.conclusion,
        workflowUrl: run.html_url,
        artifactId,
        artifactSizeBytes,
      });
    } catch (err: unknown) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Error consultando estado del compilador APK.',
      });
    }
  });

  // Extract real .apk binary from GitHub Actions artifact and stream directly as .apk file
  app.get('/api/apk/download/:artifactId', async (req, res) => {
    try {
      const cfg = getGitHubCompilerConfig();
      if (!cfg.ready) {
        res.status(400).json({ error: 'Compilador en la nube no configurado.' });
        return;
      }

      const { artifactId } = req.params;
      if (!SAFE_NUMERIC_ID.test(artifactId)) {
        res.status(400).json({ error: 'ID de artefacto inválido.' });
        return;
      }

      const safeAppName = sanitizeIdentifier(
        typeof req.query.name === 'string' ? req.query.name : 'androforge-app'
      ).toLowerCase();

      const repoPath = `/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
      const zipRes = await ghFetch(
        cfg.token,
        `${repoPath}/actions/artifacts/${artifactId}/zip`
      );
      if (!zipRes.ok) {
        res.status(502).json({ error: 'No se pudo descargar el artefacto compilado.' });
        return;
      }

      const zipBuf = Buffer.from(await zipRes.arrayBuffer());
      const archive = await JSZip.loadAsync(zipBuf);
      const apkEntry = Object.values(archive.files).find(
        (f) => !f.dir && f.name.toLowerCase().endsWith('.apk')
      );

      if (!apkEntry) {
        res.status(404).json({ error: 'El artefacto no contiene un archivo .apk.' });
        return;
      }

      const apkBuffer = await apkEntry.async('nodebuffer');
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeAppName}.apk"`
      );
      res.setHeader('Content-Length', String(apkBuffer.length));
      res.send(apkBuffer);
    } catch (err: unknown) {
      res.status(502).json({
        error:
          err instanceof Error ? err.message : 'Error descargando el archivo .apk.',
      });
    }
  });

  // Gemini AI App Generator route
  app.post('/api/ai/build-app', async (req, res) => {
    try {
      const { prompt, mode, currentProject, history } = req.body as {
        prompt?: string;
        mode?: 'new_app' | 'modify_current';
        currentProject?: Record<string, unknown>;
        history?: Array<{ role: string; text: string }>;
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Escribe qué aplicación Android quieres crear.' });
        return;
      }

      const ai = getGeminiClient();

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h) => `${h.role === 'user' ? 'Usuario' : 'IA'}: ${h.text}`)
            .join('\n')
        : '';

      const contextText =
        mode === 'modify_current' && currentProject
          ? `MODO: Modificar y mejorar la aplicación Android actual conservando lo útil y aplicando los cambios pedidos.\nProyecto actual (resumen JSON):\n${JSON.stringify({
              name: currentProject.name,
              packageName: currentProject.packageName,
              screens: currentProject.screens,
              databaseTables: currentProject.databaseTables,
              liveConfig: currentProject.liveConfig,
            })}`
          : 'MODO: Crear una nueva aplicación Android completa desde cero según la idea del usuario.';

      const fullPrompt = `${contextText}

${recentHistory ? `Conversación reciente:\n${recentHistory}\n` : ''}
Solicitud del usuario:
"${prompt.trim()}"

Genera la especificación completa en JSON siguiendo el esquema.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {
          systemInstruction: APP_BUILDER_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'La IA devolvió una respuesta vacía. Intenta describir tu app con más detalle.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);

      const screens = Array.isArray(parsed.screens)
        ? parsed.screens.map((scr: any, sIdx: number) => ({
            id: String(scr.id || `scr_${Date.now()}_${sIdx}`),
            name: String(scr.name || `Pantalla ${sIdx + 1}`).slice(0, 24),
            route: String(scr.route || `/screen-${sIdx + 1}`),
            backgroundStyle:
              scr.backgroundStyle === 'light' ||
              scr.backgroundStyle === 'midnight' ||
              scr.backgroundStyle === 'dark'
                ? scr.backgroundStyle
                : 'dark',
            widgets: Array.isArray(scr.widgets)
              ? scr.widgets.map((w: any, wIdx: number) => ({
                  id: String(w.id || `w_${Date.now()}_${sIdx}_${wIdx}`),
                  type: String(w.type || 'text_block'),
                  label: String(w.label || w.title || 'Componente'),
                  title: String(w.title || w.label || ''),
                  subtitle: w.subtitle ? String(w.subtitle) : undefined,
                  imageUrl: sanitizeImage(w.imageUrl),
                  actionFlowId: w.actionFlowId ? String(w.actionFlowId) : undefined,
                  boundTableId: w.boundTableId ? String(w.boundTableId) : undefined,
                  placeholder: w.placeholder ? String(w.placeholder) : undefined,
                  variant:
                    w.variant === 'secondary' || w.variant === 'outline'
                      ? w.variant
                      : 'primary',
                  visible: true,
                }))
              : [],
          }))
        : [];

      const databaseTables = Array.isArray(parsed.databaseTables)
        ? parsed.databaseTables.map((tbl: any, tIdx: number) => ({
            id: String(tbl.id || `tbl_${Date.now()}_${tIdx}`),
            name: String(tbl.name || `tabla_${tIdx + 1}`)
              .toLowerCase()
              .replace(/[^a-z0-9_]+/g, '_'),
            description: String(tbl.description || 'Tabla generada por AndroForge IA'),
            columns: Array.isArray(tbl.columns)
              ? tbl.columns.map((c: any, cIdx: number) => ({
                  id: String(c.id || `col_${tIdx}_${cIdx}`),
                  name: String(c.name || `campo_${cIdx + 1}`)
                    .toLowerCase()
                    .replace(/[^a-z0-9_]+/g, '_'),
                  type:
                    c.type === 'numero' ||
                    c.type === 'booleano' ||
                    c.type === 'imagen' ||
                    c.type === 'fecha'
                      ? c.type
                      : 'texto',
                }))
              : [{ id: 'col_1', name: 'titulo', type: 'texto' }],
            rows: Array.isArray(tbl.rows)
              ? tbl.rows.map((r: any, rIdx: number) => {
                  let values: Record<string, string | number | boolean> = {};
                  try {
                    const obj = JSON.parse(String(r.valuesJson || '{}'));
                    if (obj && typeof obj === 'object') {
                      values = obj;
                    }
                  } catch {
                    values = { titulo: `Registro ${rIdx + 1}` };
                  }
                  return {
                    id: String(r.id || `row_${tIdx}_${rIdx}`),
                    values,
                  };
                })
              : [],
          }))
        : [];

      const logicFlows = Array.isArray(parsed.logicFlows)
        ? parsed.logicFlows.map((f: any, fIdx: number) => ({
            id: String(f.id || `flow_${Date.now()}_${fIdx}`),
            name: String(f.name || `Flujo ${fIdx + 1}`),
            enabled: true,
            trigger: String(f.trigger || 'on_button_tap'),
            triggerSourceLabel: String(f.triggerSourceLabel || 'Botón principal'),
            conditionLabel: f.conditionLabel ? String(f.conditionLabel) : undefined,
            actions: Array.isArray(f.actions)
              ? f.actions.map((a: any, aIdx: number) => ({
                  id: String(a.id || `act_${fIdx}_${aIdx}`),
                  type: String(a.type || 'show_toast'),
                  targetScreenId: a.targetScreenId ? String(a.targetScreenId) : undefined,
                  message: a.message ? String(a.message) : undefined,
                  tableId: a.tableId ? String(a.tableId) : undefined,
                  giftName: a.giftName ? String(a.giftName) : undefined,
                  ndkFunction: a.ndkFunction ? String(a.ndkFunction) : undefined,
                  metricKey: a.metricKey ? String(a.metricKey) : undefined,
                  delta: typeof a.delta === 'number' ? a.delta : undefined,
                }))
              : [],
          }))
        : [];

      res.json({
        assistantReply: String(
          parsed.assistantReply || 'Listo, tu aplicación Android fue generada.'
        ),
        changesSummary: Array.isArray(parsed.changesSummary)
          ? parsed.changesSummary.map(String)
          : [],
        generated: {
          name: String(parsed.appName || 'App AndroForge'),
          packageName: String(parsed.packageName || 'com.androforge.generated'),
          category: String(parsed.category || 'App Android Generada con IA'),
          screens,
          logicFlows,
          databaseTables,
          liveConfig: parsed.liveConfig || null,
          ndkEnabled:
            typeof parsed.ndkEnabled === 'boolean' ? parsed.ndkEnabled : true,
          ndkJniExports: Array.isArray(parsed.ndkJniExports)
            ? parsed.ndkJniExports.map(String)
            : undefined,
        },
      });
    } catch (err: unknown) {
      console.error('Error en /api/ai/build-app:', err);
      const message =
        err instanceof Error ? err.message : 'Error al conectar con el motor de IA.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AndroForge Studio corriendo en http://localhost:${PORT}`);
  });
}

startServer();
