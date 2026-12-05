import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { analysisAPI } from '../utils/api';
import Card from '../components/Card';

const STEPS = [
  { label: 'Document processed', desc: 'Parsed input text and structure' },
  { label: 'Patent structure detected', desc: 'Separated title, claims, abstract, and description layers' },
  { label: 'Searching prior art', desc: 'Querying vector embeddings across patent reference databases' },
  { label: 'Comparing semantic similarity', desc: 'Calculating multi-dimensional cosine distance angles' },
  { label: 'Generating novelty assessment', desc: 'Evaluating claim differentiators & overlapping concepts' },
  { label: 'Preparing report', desc: 'Finalizing patentability rating score and summary' }
];

export default function Pipeline() {
  const location = useLocation();
  const navigate = useNavigate();
  const inputData = location.state;

  const [activeStep, setActiveStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState([]);
  const [error, setError] = useState('');
  const submissionByLocation = useRef(null);

  useEffect(() => {
    if (!inputData) {
      navigate('/new-analysis');
    }
  }, [inputData, navigate]);

  useEffect(() => {
    if (!inputData) return;

    let cancelled = false;
    let analysisResolved = false;
    let analysisId = null;
    let stepIndex = 0;
    let progressTimer;
    let navigationTimer;

    const finishIfReady = () => {
      if (cancelled || !analysisResolved || stepIndex < STEPS.length - 1) return;
      navigationTimer = setTimeout(() => {
        if (!cancelled) navigate(`/analysis/${analysisId}`);
      }, 600);
    };

    const progressTimerStart = () => {
      progressTimer = setInterval(() => {
        if (stepIndex < STEPS.length - 1) {
          setCompletedSteps(Array.from({ length: stepIndex + 1 }, (_, index) => index));
          stepIndex += 1;
          setActiveStep(stepIndex);
        } else {
          setCompletedSteps(STEPS.map((_, index) => index));
          clearInterval(progressTimer);
          finishIfReady();
        }
      }, 550);
    };

    if (submissionByLocation.current?.key !== location.key) {
      const request = inputData.file
        ? analysisAPI.submitUpload(
            inputData.file,
            inputData.technologyDomain,
            inputData.keywords,
            inputData.referencePatentId
          )
        : analysisAPI.submit(
            inputData.title,
            inputData.abstract,
            inputData.description,
            inputData.technologyDomain,
            inputData.keywords,
            inputData.claims,
            inputData.referencePatentId
          );
      submissionByLocation.current = { key: location.key, request };
    }

    submissionByLocation.current.request
      .then((result) => {
        if (cancelled) return;
        analysisResolved = true;
        analysisId = result.id;
        finishIfReady();
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Analysis submission failed:', err);
        setError(err.message || 'Analysis failed. Please try again.');
        clearInterval(progressTimer);
      });

    progressTimerStart();

    return () => {
      cancelled = true;
      clearInterval(progressTimer);
      clearTimeout(navigationTimer);
    };
  }, [inputData, location.key, navigate]);

  return (
    <div className="flex-1 p-8 bg-[#000000] text-[#D4D4D4] flex items-center justify-center min-h-[calc(100vh-4rem)] select-none">
      <Card className="w-full max-w-[540px] p-8 space-y-8 relative overflow-hidden">
        
        {/* Visual Scanner */}
        <div className="text-center space-y-3 pb-6 border-b border-[#262626]">
          <div className="scanner-visual mx-auto mb-4">
            <div className="scanning-line" />
            <div className="scanning-grid" />
          </div>
          <h2 className="font-display font-extrabold text-xl text-white">Analyzing patent...</h2>
          <p className="text-xs text-[#A3A3A3]">AI Sentence-Transformers mapping vector space disclosures.</p>
        </div>

        {error ? (
          <div className="space-y-4 text-center">
            <p role="alert" className="text-sm text-[#EF4444]">{error}</p>
            <button
              type="button"
              onClick={() => navigate('/new-analysis')}
              className="rounded-lg border border-[#404040] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1A1A1A]"
            >
              Return to analysis form
            </button>
          </div>
        ) : <div className="space-y-4">
          {STEPS.map((step, idx) => {
            const isCompleted = completedSteps.includes(idx);
            const isActive = idx === activeStep && !isCompleted;

            return (
              <div
                key={idx}
                className={`flex items-center gap-3 text-xs transition-all duration-200 ${
                  isCompleted ? 'text-white font-semibold' : isActive ? 'text-white font-bold' : 'text-[#525252]'
                }`}
              >
                <div className="w-5 h-5 rounded-full flex items-center justify-center shrink-0">
                  {isCompleted ? (
                    <span className="text-[#10B981] font-bold">✓</span>
                  ) : isActive ? (
                    <span className="text-white font-bold animate-pulse">●</span>
                  ) : (
                    <span className="text-[#404040]">○</span>
                  )}
                </div>
                <span>{step.label}</span>
              </div>
            );
          })}
        </div>}

      </Card>
    </div>
  );
}
