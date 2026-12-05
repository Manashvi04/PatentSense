import { jsPDF } from 'jspdf';

function printable(value) {
  if (Array.isArray(value)) return value.map(printable).join(', ');
  if (value === null || value === undefined || value === '') return 'Not provided';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

export function downloadPdf({ fileName, title, sections }) {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const textWidth = pageWidth - margin * 2;
  let y = margin;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  const titleLines = pdf.splitTextToSize(printable(title), textWidth);
  pdf.text(titleLines, margin, y);
  y += titleLines.length * 23 + 8;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100);
  pdf.text(`PatentSense report • Generated ${new Date().toLocaleString()}`, margin, y);
  y += 28;

  for (const section of sections) {
    if (y > pageHeight - margin - 32) {
      pdf.addPage();
      y = margin;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(20);
    const headingLines = pdf.splitTextToSize(printable(section.heading), textWidth);
    pdf.text(headingLines, margin, y);
    y += headingLines.length * 15 + 5;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(50);
    const lines = pdf.splitTextToSize(printable(section.content), textWidth);
    for (const line of lines) {
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(line, margin, y);
      y += 13;
    }
    y += 14;
  }

  pdf.save(fileName);
}

export function analysisPdfSections(record) {
  const matches = (record.topMatches || []).map((match, index) =>
    `${index + 1}. ${match.title || `Patent ${match.id || ''}`} — ${match.similarity ?? match.similarities?.overall ?? 'N/A'}% similarity`
  );
  return [
    { heading: 'Report', content: `ID: PS-${record.id}\nDomain: ${record.technologyDomain || record.technology_domain || 'Not provided'}\nDate: ${record.created_at || 'Not provided'}` },
    { heading: 'Scores', content: `Novelty: ${record.noveltyScore ?? record.novelty_score ?? 'N/A'}%\nSimilarity: ${record.similarityPercentage ?? record.similarity_percentage ?? 'N/A'}%` },
    { heading: 'Summary', content: record.aiSummary || record.explanation },
    { heading: 'Abstract', content: record.abstract },
    { heading: 'Description', content: record.description },
    {
      heading: 'Closest Prior Art',
      content: `${record.closestPatent?.title || record.closest_patent_title || 'Not identified'}\nPatent number: ${record.closestPatent?.patent_number || record.closest_patent_number || 'Not provided'}`
    },
    { heading: 'Similar Patents', content: matches.length ? matches : 'No match details available.' }
  ];
}
