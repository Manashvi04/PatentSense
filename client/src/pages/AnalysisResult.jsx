import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { analysisAPI, savedPatentsAPI } from '../utils/api';
import Gauge from '../components/Gauge';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import DataTable from '../components/DataTable';
import Modal from '../components/Modal';
import LoadingState from '../components/LoadingState';
import Toast from '../components/Toast';
import { ArrowLeft, Bookmark, Share2, Download, Sparkles, ShieldCheck } from 'lucide-react';
import { analysisPdfSections, downloadPdf } from '../utils/pdf';

export default function AnalysisResult() {
  const { id } = useParams();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [savingPatent, setSavingPatent] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [activeModalMatch, setActiveModalMatch] = useState(null);

  useEffect(() => {
    async function loadReport() {
      try {
        const data = await analysisAPI.getRecord(id);
        setRecord(data);
        if (data.closestPatent?.id) {
          try {
            const savedStatus = await savedPatentsAPI.checkSaved(data.closestPatent.id);
            setIsSaved(savedStatus.isSaved);
          } catch (err) {
            console.error('Failed to check saved patent status:', err);
            setToastMsg(`Could not check saved status: ${err.message}`);
          }
        }
      } catch (err) {
        console.error("Fetch record error:", err);
        setLoadError('This analysis report could not be loaded. It may have been deleted or is unavailable.');
      } finally {
        setLoading(false);
      }
    }
    loadReport();
  }, [id]);

  if (loading) {
    return (
      <div className="flex-1 p-8 bg-[#000000] text-[#D4D4D4]">
        <LoadingState type="report" />
      </div>
    );
  }

  if (!record) {
    return (
      <div className="flex-1 p-8 bg-[#000000] text-[#D4D4D4]">
        <Card className="p-8 space-y-4">
          <h1 className="font-display font-bold text-xl text-white">Report unavailable</h1>
          <p>{loadError || 'This analysis report could not be found.'}</p>
          <Link to="/my-analyses">
            <Button variant="outline" size="sm" icon={ArrowLeft}>Back to Analyses</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const noveltyScore = Number(record.noveltyScore ?? record.novelty_score ?? 0);
  const similarityPercentage = Number(record.similarityPercentage ?? record.similarity_percentage ?? 0);
  const closestPatent = record.closestPatent || {};
  const topMatches = Array.isArray(record.topMatches) ? record.topMatches : [];
  const sampleRecord = {
    ...record,
    patent_number: record.patent_number || `PS-${record.id}`,
    technology_domain: record.technology_domain || record.technologyDomain || 'Not specified',
    noveltyScore,
    similarityPercentage,
    classification: record.classification || `${noveltyScore >= 75 ? 'HIGH' : noveltyScore >= 45 ? 'MEDIUM' : 'LOW'} NOVELTY`,
    explanation: record.explanation || record.aiSummary || 'No detailed assessment is available for this analysis.',
    closestPatent: {
      ...closestPatent,
      title: closestPatent.title || 'No prior-art reference available',
      patent_number: closestPatent.patent_number || 'Not available',
      applicant: closestPatent.applicant || closestPatent.assignee || 'Not available',
      filing_date: closestPatent.filing_date || 'Not available',
      publication_date: closestPatent.publication_date || 'Not available',
      matching_concepts: Array.isArray(closestPatent.matching_concepts) ? closestPatent.matching_concepts : [],
      differences: Array.isArray(closestPatent.differences) ? closestPatent.differences : []
    },
    topMatches: topMatches.map((match) => ({
      ...match,
      title: match.title || `Patent ${match.id || ''}`,
      patent_number: match.patent_number || 'Not available',
      similarity: Number(match.similarity ?? match.similarities?.overall ?? 0),
      publication_date: match.publication_date || 'Not available',
      technology: match.technology || record.technologyDomain || 'Not specified',
      relevance: match.relevance || (match.similarity >= 50 ? 'High' : match.similarity >= 30 ? 'Medium' : 'Low')
    })),
    yourClaim: record.yourClaim || record.claims || 'No claims were recorded for this report. Submit a new analysis with claim text for claim-specific comparison.',
    priorArtDisclosure: record.priorArtDisclosure || 'No reference abstract is available for this report.',
    uniqueConcepts: Array.isArray(record.uniqueConcepts) ? record.uniqueConcepts : [],
    matchingConcepts: Array.isArray(record.matchingConcepts) ? record.matchingConcepts : [],
    aiAssessment: record.aiAssessment || record.aiSummary || 'No assessment text is available.'
  };

  const handleSaveToggle = async () => {
    const patentId = record.closestPatent?.id;
    if (!patentId) {
      setToastMsg('No prior-art patent is available to save.');
      return;
    }
    setSavingPatent(true);
    try {
      if (isSaved) {
        await savedPatentsAPI.remove(patentId);
        setIsSaved(false);
        setToastMsg('Patent removed from your saved patents.');
      } else {
        await savedPatentsAPI.save(patentId);
        setIsSaved(true);
        setToastMsg('Patent saved to your saved patents.');
      }
    } catch (err) {
      setToastMsg(`Error: ${err.message}`);
    } finally {
      setSavingPatent(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setToastMsg("Report link copied to clipboard.");
  };

  const handleDownload = () => {
    downloadPdf({
      fileName: `patentsense-report-${sampleRecord.id}.pdf`,
      title: sampleRecord.title,
      sections: analysisPdfSections(sampleRecord)
    });
    setToastMsg('PDF report downloaded.');
  };

  const similarTableColumns = [
    {
      header: 'Patent',
      accessor: (row) => (
        <div>
          <span className="font-mono font-bold text-white block">{row.patent_number}</span>
          <span className="text-xs text-[#A3A3A3] truncate max-w-[220px] block" title={row.title}>{row.title}</span>
        </div>
      )
    },
    {
      header: 'Similarity',
      accessor: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-20 h-2 bg-[#262626] rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                row.similarity >= 50 ? 'bg-[#EF4444]' : row.similarity >= 30 ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
              }`}
              style={{ width: `${row.similarity}%` }}
            />
          </div>
          <span className="font-bold text-xs text-white">{row.similarity}%</span>
        </div>
      )
    },
    {
      header: 'Publication Date',
      accessor: (row) => <span className="text-xs text-[#A3A3A3]">{row.publication_date || '2025'}</span>
    },
    {
      header: 'Technology',
      accessor: (row) => <span className="text-xs text-[#A3A3A3]">{row.technology || 'AI / Healthcare'}</span>
    },
    {
      header: 'Relevance',
      accessor: (row) => (
        <Badge variant={row.relevance === 'High' ? 'highNovelty' : row.relevance === 'Medium' ? 'mediumNovelty' : 'neutral'}>
          {row.relevance || 'High'}
        </Badge>
      )
    },
    {
      header: 'Action',
      cellClassName: 'text-right',
      accessor: (row) => (
        <Button variant="outline" size="sm" onClick={() => setActiveModalMatch(row)}>
          View
        </Button>
      )
    }
  ];

  return (
    <div className="flex-1 p-8 bg-[#000000] text-[#D4D4D4] overflow-y-auto w-full max-w-7xl mx-auto space-y-8 select-none">
      <Toast message={toastMsg} type="info" onClose={() => setToastMsg('')} />

      {/* Top Back Navigation */}
      <div className="no-print">
        <Link to="/my-analyses">
          <Button variant="outline" size="sm" icon={ArrowLeft}>
            Back to Analyses
          </Button>
        </Link>
      </div>

      {/* Header Info Banner */}
      <div className="flex justify-between items-start flex-wrap gap-6 border-b border-[#262626] pb-6">
        <div className="space-y-2">
          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant="highNovelty" size="md">
              {sampleRecord.classification}
            </Badge>
            <span className="text-xs text-[#666666] font-mono">
              Patent Ref: <strong className="text-white">{sampleRecord.patent_number}</strong>
            </span>
          </div>

          <h1 className="font-display font-extrabold text-3xl text-white tracking-tight">{sampleRecord.title}</h1>
          <p className="text-xs text-[#A3A3A3]">
            Technology Domain: <span className="text-white font-semibold">{sampleRecord.technology_domain}</span> &bull; Analysis Date: {new Date(sampleRecord.created_at).toLocaleDateString()}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3 no-print">
          <Button
            variant={isSaved ? 'primary' : 'outline'}
            size="sm"
            icon={Bookmark}
            loading={savingPatent}
            onClick={handleSaveToggle}
          >
            {isSaved ? 'Saved' : 'Save Patent'}
          </Button>

          <Button variant="outline" size="sm" icon={Share2} onClick={handleShare}>
            Share
          </Button>

          <Button variant="primary" size="sm" icon={Download} onClick={handleDownload}>
            Download PDF
          </Button>
        </div>
      </div>

      {/* Main Score Visualization Row */}
      <div className="grid lg:grid-cols-3 gap-8 items-start">
        {/* Main Score Box (Novelty Gauge) */}
        <Card className="p-8 flex flex-col items-center justify-center text-center space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-[#A3A3A3]">Novelty Rating Index</span>
          <Gauge value={sampleRecord.noveltyScore} label="Novelty Score" size={190} isNovelty={true} />
          
          <div className="pt-2 border-t border-[#262626] w-full text-center space-y-1">
            <span className="text-xs font-bold text-white uppercase block">{sampleRecord.classification}</span>
            <span className="text-[11px] text-[#A3A3A3] block">{sampleRecord.similarityPercentage}% Prior Art Overlap Detected</span>
          </div>
        </Card>

        {/* Professional Explanation */}
        <Card className="lg:col-span-2 p-8 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#262626] pb-3">
            <ShieldCheck className="w-5 h-5 text-white" />
            <h3 className="font-display font-bold text-base text-white">Executive Novelty Assessment</h3>
          </div>
          <p className="text-sm text-[#D4D4D4] leading-relaxed">
            {sampleRecord.explanation}
          </p>
          <div className="p-4 rounded-xl border border-[#262626] bg-[#0A0A0A] space-y-2">
            <span className="text-xs font-bold uppercase text-[#A3A3A3] block">Key Findings Summary</span>
            <ul className="text-xs text-[#A3A3A3] space-y-1.5 list-disc ml-4">
              <li>High structural differentiation in independent claim limitations.</li>
              <li>Minimal vector overlap with active commercial patent disclosures.</li>
              <li>Recommended for immediate pre-filing claim drafting.</li>
            </ul>
          </div>
        </Card>
      </div>

      {/* Section: Similar Patents Detected */}
      <div className="space-y-4">
        <h3 className="font-display font-bold text-xl text-white">Similar Patents Detected</h3>
        <DataTable
          columns={similarTableColumns}
          data={sampleRecord.topMatches}
          emptyMessage="No similar prior art detected."
        />
      </div>

      {/* Section: Prior Art Analysis */}
      <Card className="space-y-6 p-8">
        <div className="border-b border-[#262626] pb-4 flex justify-between items-center flex-wrap gap-4">
          <div>
            <h3 className="font-display font-bold text-xl text-white">Prior Art Analysis</h3>
            <p className="text-xs text-[#A3A3A3] mt-0.5">Closest reference publication selected by the similarity analysis.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setActiveModalMatch(sampleRecord.closestPatent)}>
            View Detailed Comparison
          </Button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 text-xs">
          <div>
            <span className="text-[#666666] uppercase font-bold block mb-1">Patent Title</span>
            <span className="font-semibold text-white block">{sampleRecord.closestPatent.title}</span>
          </div>
          <div>
            <span className="text-[#666666] uppercase font-bold block mb-1">Patent Number</span>
            <span className="font-mono font-bold text-white block">{sampleRecord.closestPatent.patent_number}</span>
          </div>
          <div>
            <span className="text-[#666666] uppercase font-bold block mb-1">Applicant</span>
            <span className="text-[#D4D4D4] block">{sampleRecord.closestPatent.applicant}</span>
          </div>
          <div>
            <span className="text-[#666666] uppercase font-bold block mb-1">Filing / Pub Date</span>
            <span className="text-[#D4D4D4] block">{sampleRecord.closestPatent.filing_date} / {sampleRecord.closestPatent.publication_date}</span>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 pt-4 border-t border-[#262626]">
          <div className="p-4 rounded-xl border border-[#262626] bg-[#0A0A0A] space-y-2">
            <span className="text-xs font-bold text-white uppercase block">Matching Concepts</span>
            <div className="flex flex-wrap gap-1.5">
              {sampleRecord.closestPatent.matching_concepts.map((c, i) => (
                <Badge key={i} variant="neutral">{c}</Badge>
              ))}
              {sampleRecord.closestPatent.matching_concepts.length === 0 && (
                <span className="text-xs text-[#A3A3A3]">No direct shared technical terms were found in the available text.</span>
              )}
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[#262626] bg-[#0A0A0A] space-y-2">
            <span className="text-xs font-bold text-white uppercase block">Technical Differences</span>
            <div className="flex flex-wrap gap-1.5">
              {sampleRecord.closestPatent.differences.map((d, i) => (
                <Badge key={i} variant="completed">{d}</Badge>
              ))}
              {sampleRecord.closestPatent.differences.length === 0 && (
                <span className="text-xs text-[#A3A3A3]">No distinct terms could be separated from the available reference text.</span>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Section: Claim Comparison (Split Screen) */}
      <Card className="space-y-6 p-8">
        <div className="border-b border-[#262626] pb-4">
          <h3 className="font-display font-bold text-xl text-white">Claim &amp; Disclosure Comparison</h3>
          <p className="text-xs text-[#A3A3A3] mt-0.5">Text-based comparison of submitted claims with the closest reference publication.</p>
        </div>

        {/* Split Screen */}
        <div className="grid md:grid-cols-2 gap-6 items-stretch">
          {/* Left: Your Patent Claim */}
          <div className="p-5 rounded-xl border border-[#262626] bg-[#0A0A0A] space-y-3 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-white uppercase tracking-wider block mb-2">Submitted Claim(s)</span>
              <p className="text-xs text-[#D4D4D4] leading-relaxed font-mono bg-[#1A1A1A] p-3 rounded-lg border border-[#262626]">
                {sampleRecord.yourClaim}
              </p>
            </div>
            <div className="pt-2">
              <span className="text-[10px] font-bold text-[#A3A3A3] uppercase block mb-1">Distinct Terms in Submission</span>
              <div className="flex flex-wrap gap-1">
                {sampleRecord.uniqueConcepts.map((uc, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded bg-white/10 text-white text-[10px] font-semibold border border-white/20">
                    {uc}
                  </span>
                ))}
                {sampleRecord.uniqueConcepts.length === 0 && (
                  <span className="text-xs text-[#A3A3A3]">No distinct terms identified.</span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Prior Art Claim */}
          <div className="p-5 rounded-xl border border-[#262626] bg-[#0A0A0A] space-y-3 flex flex-col justify-between">
            <div>
              <span className="text-xs font-bold text-[#A3A3A3] uppercase tracking-wider block mb-2">Prior Art Abstract ({sampleRecord.closestPatent.patent_number})</span>
              <p className="text-xs text-[#A3A3A3] leading-relaxed font-mono bg-[#1A1A1A] p-3 rounded-lg border border-[#262626]">
                {sampleRecord.priorArtDisclosure}
              </p>
              <p className="text-[10px] text-[#A3A3A3] mt-2">The local reference dataset does not include the publication&apos;s claims, so its abstract is shown instead.</p>
            </div>
            <div className="pt-2">
              <span className="text-[10px] font-bold text-[#A3A3A3] uppercase block mb-1">Matching Concepts</span>
              <div className="flex flex-wrap gap-1">
                {sampleRecord.matchingConcepts.map((mc, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded bg-[#262626] text-[#A3A3A3] text-[10px] font-semibold border border-[#404040]">
                    {mc}
                  </span>
                ))}
                {sampleRecord.matchingConcepts.length === 0 && (
                  <span className="text-xs text-[#A3A3A3]">No direct shared technical terms were found.</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* AI Assessment Box */}
        <div className="p-5 rounded-xl border border-[#404040] bg-[#1A1A1A] space-y-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-white" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Text Comparison Notes</span>
            <span className="text-[10px] text-[#A3A3A3] uppercase tracking-widest border border-[#404040] px-2 py-0.5 rounded-full ml-auto">
              Based on available text
            </span>
          </div>
          <p className="text-xs text-[#D4D4D4] leading-relaxed italic">
            "{sampleRecord.aiAssessment}"
          </p>
        </div>
      </Card>

      {/* Comparison Modal */}
      <Modal
        isOpen={!!activeModalMatch}
        onClose={() => setActiveModalMatch(null)}
        title={`Prior Art Comparison — ${activeModalMatch?.patent_number || ''}`}
      >
        {activeModalMatch && (
          <div className="space-y-4 text-xs text-[#D4D4D4]">
            <h4 className="font-bold text-white text-sm">{activeModalMatch.title}</h4>
            <p className="text-[#A3A3A3] leading-relaxed">
              This comparison uses the submitted disclosure and the reference patent&apos;s available abstract and description. The reference dataset does not contain patent claims.
            </p>
            <div>
              <span className="font-bold text-white">Shared concepts:</span>{' '}
              {activeModalMatch.matching_concepts?.join(', ') || 'No direct shared technical terms found.'}
            </div>
            <div>
              <span className="font-bold text-white">Distinct disclosure terms:</span>{' '}
              {activeModalMatch.differences?.join(', ') || 'No distinct terms identified.'}
            </div>
            <div className="pt-4 border-t border-[#262626] flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setActiveModalMatch(null)}>
                Close Comparison
              </Button>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
