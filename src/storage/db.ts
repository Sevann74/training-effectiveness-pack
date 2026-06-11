import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CourseProject } from '@/models/types';

interface AuthoringDB extends DBSchema {
  projects: {
    key: string;
    value: CourseProject;
    indexes: {
      'by-updated': string;
    };
  };
  assets: {
    key: string;
    value: {
      id: string;
      projectId: string;
      name: string;
      type: string;
      mimeType: string;
      data: Blob;
      createdAt: string;
    };
    indexes: {
      'by-project': string;
    };
  };
}

let dbInstance: IDBPDatabase<AuthoringDB> | null = null;

async function getDB(): Promise<IDBPDatabase<AuthoringDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<AuthoringDB>('authoring-tool', 1, {
    upgrade(db) {
      // Projects store
      const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
      projectStore.createIndex('by-updated', 'updatedAt');

      // Assets store (binary blobs)
      const assetStore = db.createObjectStore('assets', { keyPath: 'id' });
      assetStore.createIndex('by-project', 'projectId');
    },
  });

  return dbInstance;
}

// --- Project Operations ---

export async function saveProject(project: CourseProject): Promise<void> {
  const db = await getDB();
  await db.put('projects', { ...project, updatedAt: new Date().toISOString() });
}

export async function getProject(id: string): Promise<CourseProject | undefined> {
  const db = await getDB();
  return db.get('projects', id);
}

export async function getAllProjects(): Promise<CourseProject[]> {
  const db = await getDB();
  return db.getAllFromIndex('projects', 'by-updated');
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projects', id);
  // Also delete associated assets
  const assets = await db.getAllFromIndex('assets', 'by-project', id);
  for (const asset of assets) {
    await db.delete('assets', asset.id);
  }
}

// --- Asset Operations ---

export async function saveAsset(file: File, projectId: string = 'global'): Promise<string> {
  const db = await getDB();
  const id = `asset_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  await db.put('assets', {
    id,
    projectId,
    name: file.name,
    type: file.type.split('/')[0] || 'file',
    mimeType: file.type,
    data: file,
    createdAt: new Date().toISOString(),
  });
  
  return id;
}

export async function getAsset(id: string): Promise<Blob | undefined> {
  const db = await getDB();
  const asset = await db.get('assets', id);
  return asset?.data;
}

export function getAssetUrl(assetId: string): string {
  // Return a placeholder for now - will be replaced with actual blob URL in component
  return `idb://asset/${assetId}`;
}

export async function getAssetBlobUrl(assetId: string): Promise<string> {
  const blob = await getAsset(assetId);
  if (!blob) return '';
  return URL.createObjectURL(blob);
}

export async function getProjectAssets(projectId: string) {
  const db = await getDB();
  return db.getAllFromIndex('assets', 'by-project', projectId);
}

// --- Import/Export JSON ---

export function exportProjectJSON(project: CourseProject): string {
  return JSON.stringify(project, null, 2);
}

export function importProjectJSON(json: string): CourseProject {
  const parsed = JSON.parse(json) as CourseProject;
  if (!parsed.id || !parsed.title || !parsed.screens) {
    throw new Error('Invalid project file');
  }
  return parsed;
}
