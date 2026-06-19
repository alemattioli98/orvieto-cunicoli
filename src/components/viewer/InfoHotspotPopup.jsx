import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Info, FileText } from 'lucide-react';
import { resolveAsset } from '@/lib/assets';
import PdfViewerModal from './PdfViewerModal';

export default function InfoHotspotPopup({ hotspot, screenX, screenY, onClose }) {
  const [imgUrl, setImgUrl] = useState('');
  const [pdfOpen, setPdfOpen] = useState(false);

  useEffect(() => { resolveAsset(hotspot?.image_url).then(setImgUrl); }, [hotspot?.image_url]);

  if (!hotspot) return null;

  const isMobile = window.innerWidth < 640;
  const style = isMobile
    ? { left: '50%', bottom: 80, transform: 'translateX(-50%)', top: 'auto' }
    : {
        left: Math.min(screenX + 16, window.innerWidth - 304),
        top: Math.max(Math.min(screenY - 60, window.innerHeight - 360), 60),
      };

  return (
    <>
      <AnimatePresence>
        <motion.div
          key="info-popup"
          initial={{ opacity: 0, scale: 0.92, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 8 }}
          transition={{ duration: 0.16 }}
          onClick={e => e.stopPropagation()}
          className="fixed z-50 w-72 rounded-2xl overflow-hidden glass-strong"
          style={style}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-amber-500/25 flex items-center justify-center flex-shrink-0">
                <Info className="w-4 h-4 text-amber-300" />
              </div>
              <span className="text-white font-semibold text-sm leading-tight">{hotspot.label}</span>
            </div>
            <button
              onClick={onClose}
              className="text-white/70 hover:text-white transition-colors flex-shrink-0 -m-1.5 p-1.5 rounded-md hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Image */}
          {hotspot.image_url && imgUrl && (
            <div className="px-4 pb-2">
              <img src={imgUrl} alt={hotspot.label || 'immagine'} className="w-full max-h-44 object-cover rounded-lg border border-white/10" />
            </div>
          )}

          {hotspot.description && (
            <p className="text-white/85 text-xs leading-relaxed px-4 pb-3">
              {hotspot.description}
            </p>
          )}

          {(hotspot.pdf_key || hotspot.link_url) && (
            <div className="px-4 pb-4 flex flex-col gap-2">
              {hotspot.pdf_key && (
                <button
                  onClick={() => setPdfOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {hotspot.pdf_name ? `Apri ${hotspot.pdf_name}` : 'Apri documento PDF'}
                </button>
              )}
              {hotspot.link_url && (
                <a
                  href={hotspot.link_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-300 hover:text-blue-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {hotspot.link_label || 'Scopri di più'}
                </a>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* PDF viewer (portaled to body so it covers the whole window) */}
      {createPortal(
        <PdfViewerModal
          open={pdfOpen}
          onClose={() => setPdfOpen(false)}
          fileKey={hotspot.pdf_key}
          fileName={hotspot.pdf_name}
        />,
        document.body
      )}
    </>
  );
}
