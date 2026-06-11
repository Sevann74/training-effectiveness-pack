import { useProjectStore } from '@/store/useProjectStore';
import { saveAsset, getAssetBlobUrl } from '@/storage/db';
import { extractColorsFromImage } from '@/utils/colorExtraction';
import { X, Upload, Sparkles } from 'lucide-react';
import { useRef, useState, useEffect } from 'react';

export function RightPanel() {
  const { project, rightPanel, setRightPanel, updateTheme, updateTrackingSettings, updateQuizSettings } = useProjectStore();
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [extracting, setExtracting] = useState(false);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState('');

  useEffect(() => {
    if (project?.theme.logoAssetId) {
      getAssetBlobUrl(project.theme.logoAssetId).then(setLogoPreviewUrl);
    } else if (project?.theme.logoUrl) {
      setLogoPreviewUrl(project.theme.logoUrl);
    } else {
      setLogoPreviewUrl('');
    }
  }, [project?.theme.logoAssetId, project?.theme.logoUrl]);

  if (!project || !rightPanel || rightPanel === 'screen') return null;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    try {
      const assetId = await saveAsset(file);
      updateTheme({ logoAssetId: assetId });
    } catch (error) {
      alert('Failed to upload logo');
    }
  };

  const handleExtractColors = async () => {
    if (!project.theme.logoAssetId) return;
    
    setExtracting(true);
    try {
      const blobUrl = await getAssetBlobUrl(project.theme.logoAssetId);
      if (!blobUrl) {
        throw new Error('Failed to load logo from storage');
      }
      
      const response = await fetch(blobUrl);
      const blob = await response.blob();
      const file = new File([blob], 'logo', { type: blob.type });
      
      const colors = await extractColorsFromImage(file);
      updateTheme({
        primaryColor: colors.primary,
        secondaryColor: colors.secondary,
        accentColor: colors.accent,
      });
    } catch (error) {
      console.error('Color extraction error:', error);
      alert(`Failed to extract colors from logo: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="w-80 modern-sidebar border-l border-slate-100 flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-5 border-b border-slate-100">
        <h3 className="text-base font-semibold text-slate-900">
          {rightPanel === 'theme' ? 'Theme Settings' : 'Course Settings'}
        </h3>
        <button onClick={() => setRightPanel(null)} className="p-1.5 hover:bg-slate-100 rounded-lg transition-colors">
          <X size={16} className="text-slate-500" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {rightPanel === 'theme' && (
          <>
            <div>
              <label className="modern-label">Logo</label>
              <div className="space-y-2">
                {(project.theme.logoAssetId || project.theme.logoUrl) && logoPreviewUrl && (
                  <div className="relative w-full h-24 modern-card p-4 flex items-center justify-center">
                    <img
                      src={logoPreviewUrl}
                      alt="Logo"
                      className="max-w-full max-h-full object-contain"
                      onError={(e) => {
                        console.error('Logo failed to load');
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
                <div className="flex gap-2">
                  <button
                    onClick={() => logoInputRef.current?.click()}
                    className="flex-1 btn-modern-secondary text-sm"
                  >
                    <Upload size={14} />
                    {project.theme.logoAssetId || project.theme.logoUrl ? 'Change' : 'Upload'}
                  </button>
                  {project.theme.logoAssetId && (
                    <button
                      onClick={handleExtractColors}
                      disabled={extracting}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-violet-50 text-violet-700 border border-violet-200 rounded-lg hover:bg-violet-100 transition-colors disabled:opacity-50"
                    >
                      <Sparkles size={14} />
                      {extracting ? 'Extracting...' : 'Extract Colors'}
                    </button>
                  )}
                </div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </div>
            </div>

            <div>
              <label className="modern-label">Primary Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={project.theme.primaryColor}
                  onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                  className="w-10 h-10 rounded-lg cursor-pointer border border-slate-200"
                />
                <input
                  type="text"
                  value={project.theme.primaryColor}
                  onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                  className="modern-input"
                />
              </div>
            </div>

            <div>
              <label className="modern-label">Secondary Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={project.theme.secondaryColor}
                  onChange={(e) => updateTheme({ secondaryColor: e.target.value })}
                  className="w-10 h-10 rounded-lg cursor-pointer border border-slate-200"
                />
                <input
                  type="text"
                  value={project.theme.secondaryColor}
                  onChange={(e) => updateTheme({ secondaryColor: e.target.value })}
                  className="modern-input"
                />
              </div>
            </div>

            <div>
              <label className="modern-label">Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={project.theme.accentColor}
                  onChange={(e) => updateTheme({ accentColor: e.target.value })}
                  className="w-10 h-10 rounded-lg cursor-pointer border border-slate-200"
                />
                <input
                  type="text"
                  value={project.theme.accentColor}
                  onChange={(e) => updateTheme({ accentColor: e.target.value })}
                  className="modern-input"
                />
              </div>
            </div>

            <div>
              <label className="modern-label">Font Family</label>
              <select
                value={project.theme.fontFamily}
                onChange={(e) => updateTheme({ fontFamily: e.target.value })}
                className="modern-input"
              >
                <option value="Inter, system-ui, sans-serif">Inter</option>
                <option value="'Source Sans Pro', sans-serif">Source Sans Pro</option>
                <option value="'Roboto', sans-serif">Roboto</option>
                <option value="'Open Sans', sans-serif">Open Sans</option>
                <option value="Georgia, serif">Georgia</option>
              </select>
            </div>

            <div>
              <label className="modern-label">Button Style</label>
              <select
                value={project.theme.buttonStyle}
                onChange={(e) => updateTheme({ buttonStyle: e.target.value as 'rounded' | 'square' | 'pill' })}
                className="modern-input"
              >
                <option value="rounded">Rounded</option>
                <option value="square">Square</option>
                <option value="pill">Pill</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Dark Mode</label>
              <button
                onClick={() => updateTheme({ darkMode: !project.theme.darkMode })}
                className={`w-11 h-6 rounded-full transition-colors ${project.theme.darkMode ? 'bg-slate-900' : 'bg-slate-200'}`}
              >
                <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${project.theme.darkMode ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
          </>
        )}

        {rightPanel === 'settings' && (
          <>
            <div>
              <label className="modern-label">Course Title</label>
              <input
                type="text"
                value={project.title}
                onChange={(e) => useProjectStore.getState().updateProjectMeta({ title: e.target.value })}
                className="modern-input"
              />
            </div>

            <div>
              <label className="modern-label">Description</label>
              <textarea
                value={project.description}
                onChange={(e) => useProjectStore.getState().updateProjectMeta({ description: e.target.value })}
                rows={3}
                className="modern-input resize-none"
              />
            </div>

            <div>
              <label className="modern-label">Version</label>
              <input
                type="text"
                value={project.version}
                onChange={(e) => useProjectStore.getState().updateProjectMeta({ version: e.target.value })}
                className="modern-input"
              />
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">Completion Tracking</h4>
              <select
                value={project.trackingSettings.completionCriteria}
                onChange={(e) => updateTrackingSettings({ completionCriteria: e.target.value as 'allScreens' | 'requiredScreens' | 'quizPass' | 'manual' })}
                className="modern-input"
              >
                <option value="allScreens">All screens viewed</option>
                <option value="requiredScreens">Required screens only</option>
                <option value="quizPass">Quiz pass required</option>
                <option value="manual">Manual completion</option>
              </select>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h4 className="text-sm font-semibold text-slate-900 mb-3">Quiz Settings</h4>
              <div className="space-y-4">
                <div>
                  <label className="modern-label">Pass Score (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={project.quizSettings.passScore}
                    onChange={(e) => updateQuizSettings({ passScore: Number(e.target.value) })}
                    className="modern-input"
                  />
                </div>
                <div>
                  <label className="modern-label">Max Attempts</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={project.quizSettings.maxAttempts}
                    onChange={(e) => updateQuizSettings({ maxAttempts: Number(e.target.value) })}
                    className="modern-input"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Randomize Questions</label>
                  <button
                    onClick={() => updateQuizSettings({ randomizeQuestions: !project.quizSettings.randomizeQuestions })}
                    className={`w-11 h-6 rounded-full transition-colors ${project.quizSettings.randomizeQuestions ? 'bg-slate-900' : 'bg-slate-200'}`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${project.quizSettings.randomizeQuestions ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
