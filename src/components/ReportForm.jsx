import { useEffect, useRef, useState } from 'react';
import { SAMPLE_REPORTS } from '../data/sampleReports.js';
import { formatFileSize, readImageFile } from '../utils/fileHelpers.js';
import {
  AlertTriangleIcon,
  ImageUploadIcon,
  MicIcon,
  SparkleIcon,
  TrashIcon
} from './Icons.jsx';

export function ReportForm({ onSubmitReport, isSubmitting, apiError, onClearError }) {
  const [reportText, setReportText] = useState('');
  const [image, setImage] = useState(null);
  const [imageError, setImageError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const [sampleIndex, setSampleIndex] = useState(0);
  const [usedVoice, setUsedVoice] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [validationError, setValidationError] = useState('');

  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors on unmount
        }
      }
    };
  }, []);

  function stopVoiceInput() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimTranscript('');
  }

  function toggleVoiceInput() {
    setVoiceError('');
    setValidationError('');
    if (onClearError) onClearError();

    if (isListening) {
      stopVoiceInput();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError(
        'Voice dictation is not supported in this browser. You can still type your report.'
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setUsedVoice(true);
    };

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk.trim()) {
        setReportText((prev) => {
          const separator = prev.trim().length > 0 ? ' ' : '';
          return `${prev.trimEnd()}${separator}${finalChunk.trim()}`;
        });
      }
      setInterimTranscript(interimChunk.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setVoiceError('Microphone access was denied. Check browser permissions to use voice input.');
      } else if (event.error === 'no-speech') {
        setVoiceError('No speech was detected. Try speaking closer to the microphone.');
      } else if (event.error !== 'aborted') {
        setVoiceError(`Voice input stopped (${event.error}).`);
      }
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setVoiceError('Could not start microphone dictation.');
      setIsListening(false);
    }
  }

  async function handleFileSelect(file) {
    if (!file) return;
    setImageError('');
    setValidationError('');
    if (onClearError) onClearError();

    try {
      const processed = await readImageFile(file);
      setImage(processed);
    } catch (err) {
      setImageError(err.message);
    }
  }

  function handleLoadSample(indexToLoad = sampleIndex) {
    stopVoiceInput();
    const chosen = SAMPLE_REPORTS[indexToLoad % SAMPLE_REPORTS.length];
    setReportText(chosen.text);
    setUsedVoice(false);
    setValidationError('');
    setVoiceError('');
    if (onClearError) onClearError();
    setSampleIndex((indexToLoad + 1) % SAMPLE_REPORTS.length);
  }

  function handleClearForm() {
    stopVoiceInput();
    setReportText('');
    setImage(null);
    setImageError('');
    setVoiceError('');
    setValidationError('');
    setUsedVoice(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onClearError) onClearError();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    stopVoiceInput();
    setValidationError('');
    if (onClearError) onClearError();

    const trimmed = reportText.trim();
    if (!trimmed && !image) {
      setValidationError(
        'Please describe the emergency situation (via text or voice) or attach a photo before submitting.'
      );
      return;
    }

    let inputMode = 'text';
    if (usedVoice && image) inputMode = 'multimodal';
    else if (image && trimmed) inputMode = 'multimodal';
    else if (image) inputMode = 'image';
    else if (usedVoice) inputMode = 'voice';

    const ok = await onSubmitReport({
      reportText: trimmed,
      image,
      inputMode
    });

    if (ok) {
      setReportText('');
      setImage(null);
      setUsedVoice(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  const nextSample = SAMPLE_REPORTS[sampleIndex];

  return (
    <section className="panel intake-panel" aria-labelledby="intake-heading">
      <div className="panel-header">
        <div>
          <h2 id="intake-heading" className="panel-title">
            Submit Flood Report
          </h2>
          <p className="panel-subtitle">
            Enter plain-language details, dictate by voice, or attach a scene photo.
          </p>
        </div>

        <div className="sample-controls">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => handleLoadSample(sampleIndex)}
            disabled={isSubmitting}
            title={`Load sample: ${nextSample.label}`}
          >
            <SparkleIcon size={15} />
            <span>Load Sample Report</span>
          </button>
        </div>
      </div>

      <div className="sample-presets" aria-label="Sample scenario presets">
        <span className="sample-presets-label">Presets:</span>
        {SAMPLE_REPORTS.map((sample, idx) => (
          <button
            key={sample.id}
            type="button"
            className={`preset-chip preset-chip--${sample.expectedLevel}`}
            onClick={() => handleLoadSample(idx)}
            disabled={isSubmitting}
          >
            {sample.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="report-form" noValidate>
        <div className="form-group">
          <div className="label-row">
            <label htmlFor="report-text" className="form-label">
              Situation Description
            </label>
            <span className="char-counter" aria-live="polite">
              {reportText.length.toLocaleString()} / 10,000 chars
            </span>
          </div>

          <textarea
            id="report-text"
            className="report-textarea"
            rows={5}
            maxLength={10000}
            value={reportText}
            onChange={(e) => {
              setReportText(e.target.value);
              if (validationError) setValidationError('');
              if (onClearError) onClearError();
            }}
            placeholder="Describe what is happening, water depth/movement, people needing help, hazards (e.g., downed wires, gas smell), and location if known..."
            aria-describedby="report-text-help"
            disabled={isSubmitting}
          />

          <div className="textarea-toolbar">
            <p id="report-text-help" className="field-help">
              Only share locations you directly know — FloodLens will never invent a missing location.
            </p>

            <button
              type="button"
              className={`btn btn--voice ${isListening ? 'btn--voice-active' : ''}`}
              onClick={toggleVoiceInput}
              disabled={isSubmitting || !speechSupported}
              aria-pressed={isListening}
              title={
                speechSupported
                  ? 'Dictate emergency report using microphone'
                  : 'Voice input unavailable in this browser'
              }
            >
              <MicIcon size={16} />
              <span>
                {!speechSupported
                  ? 'Voice Unsupported'
                  : isListening
                    ? 'Stop Listening'
                    : 'Voice Input'}
              </span>
            </button>
          </div>

          {isListening && (
            <div className="voice-live-box" role="status" aria-live="polite">
              <span className="pulse-dot" aria-hidden="true" />
              <span>
                Listening... {interimTranscript ? `"${interimTranscript}"` : 'Speak clearly.'}
              </span>
            </div>
          )}

          {voiceError && (
            <p className="inline-feedback inline-feedback--warn" role="alert">
              {voiceError}
            </p>
          )}
        </div>

        <div className="form-group">
          <span className="form-label">Optional Scene Photo (JPEG, PNG, WebP, GIF · max 4 MB)</span>

          {!image ? (
            <div
              className={`upload-dropzone ${isDragging ? 'upload-dropzone--active' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer?.files?.[0];
                handleFileSelect(dropped);
              }}
            >
              <input
                ref={fileInputRef}
                id="scene-image"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
                disabled={isSubmitting}
              />
              <label htmlFor="scene-image" className="upload-dropzone-label">
                <ImageUploadIcon size={22} />
                <span>
                  <strong>Choose a photo</strong> or drag and drop here
                </span>
                <span className="upload-hint">
                  Photos help Gemini identify visible hazards (still treated as unverified)
                </span>
              </label>
            </div>
          ) : (
            <div className="image-preview-card">
              <img
                src={image.previewUrl}
                alt={`Preview of uploaded file ${image.name}`}
                className="image-preview-thumb"
              />
              <div className="image-preview-meta">
                <p className="image-preview-name">{image.name}</p>
                <p className="image-preview-size">
                  {image.mimeType} · {formatFileSize(image.size)}
                </p>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setImage(null);
                    setImageError('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  disabled={isSubmitting}
                >
                  <TrashIcon size={14} />
                  <span>Remove photo</span>
                </button>
              </div>
            </div>
          )}

          {imageError && (
            <p className="inline-feedback inline-feedback--error" role="alert">
              {imageError}
            </p>
          )}
        </div>

        {(validationError || apiError) && (
          <div className="alert-box alert-box--error" role="alert">
            <AlertTriangleIcon size={18} />
            <div>
              <strong>Submission Error</strong>
              <p>{validationError || apiError}</p>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleClearForm}
            disabled={isSubmitting || (!reportText && !image)}
          >
            Clear Form
          </button>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="spinner" aria-hidden="true" />
                <span>Analysing with Gemini...</span>
              </>
            ) : (
              <span>Analyse Incident Report</span>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
