import { useState, useRef, useEffect } from 'react';
import { Upload, Link, X, Image as ImageIcon } from 'lucide-react';
import { saveAsset, getAssetBlobUrl } from '@/storage/db';

interface AssetPickerProps {
  value?: string;
  onChange: (assetId: string) => void;
  onUrlChange?: (url: string) => void;
  label?: string;
  accept?: string;
  showUrlOption?: boolean;
}

export function AssetPicker({ 
  value, 
  onChange, 
  onUrlChange,
  label = 'Image',
  accept = 'image/*',
  showUrlOption = true 
}: AssetPickerProps) {
  const [mode, setMode] = useState<'upload' | 'url'>('upload');
  const [uploading, setUploading] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!value) {
      setPreviewUrl('');
      return;
    }

    if (value.startsWith('http')) {
      setPreviewUrl(value);
    } else if (value.startsWith('asset_')) {
      getAssetBlobUrl(value).then(setPreviewUrl);
    } else {
      setPreviewUrl(value);
    }
  }, [value]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const assetId = await saveAsset(file);
      onChange(assetId);
    } catch (error) {
      alert('Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  const handleUrlSubmit = () => {
    if (urlInput.trim() && onUrlChange) {
      onUrlChange(urlInput.trim());
      setUrlInput('');
    }
  };

  const handleClear = () => {
    onChange('');
    if (onUrlChange) onUrlChange('');
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-muted-foreground">{label}</label>
      
      {/* Preview */}
      {value && previewUrl && (
        <div className="relative w-full h-32 border border-border rounded-lg overflow-hidden bg-muted/30 flex items-center justify-center group">
          <img
            src={previewUrl}
            alt="Preview"
            className="max-w-full max-h-full object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23ddd" width="100" height="100"/%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999"%3EError%3C/text%3E%3C/svg%3E';
            }}
          />
          <button
            onClick={handleClear}
            className="absolute top-2 right-2 p-1.5 bg-destructive text-white rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Mode Tabs */}
      {showUrlOption && (
        <div className="flex gap-1 p-1 bg-muted/50 rounded-md">
          <button
            onClick={() => setMode('upload')}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              mode === 'upload' ? 'bg-white shadow-sm' : 'hover:bg-white/50'
            }`}
          >
            <Upload size={12} className="inline mr-1.5" />
            Upload
          </button>
          <button
            onClick={() => setMode('url')}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              mode === 'url' ? 'bg-white shadow-sm' : 'hover:bg-white/50'
            }`}
          >
            <Link size={12} className="inline mr-1.5" />
            URL
          </button>
        </div>
      )}

      {/* Upload Mode */}
      {mode === 'upload' && (
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium bg-white border border-border rounded-md hover:bg-muted/50 transition-colors disabled:opacity-50"
        >
          {uploading ? (
            <>
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Uploading...
            </>
          ) : (
            <>
              <ImageIcon size={16} />
              {value ? 'Change File' : 'Choose File'}
            </>
          )}
        </button>
      )}

      {/* URL Mode */}
      {mode === 'url' && showUrlOption && (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
            placeholder="https://example.com/image.jpg"
            className="flex-1 text-sm px-2 py-1.5 border border-border rounded-md"
          />
          <button
            onClick={handleUrlSubmit}
            disabled={!urlInput.trim()}
            className="px-3 py-1.5 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFileUpload}
      />
    </div>
  );
}
