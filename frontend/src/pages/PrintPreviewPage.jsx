import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import api from '../api/client';
import PrintableReport from '../components/PrintableReport';
import './PrintPreviewPage.css';

export default function PrintPreviewPage() {
  const { reportId } = useParams();
  const navigate = useNavigate();
  const printRef = useRef();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchReport();
  }, [reportId]);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const data = await api.getReport(reportId);
      setReport(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadPDF = async () => {
    try {
      const element = printRef.current;
      if (!element) return;

      // Capture the element as canvas
      const canvas = await html2canvas(element, {
        scale: 3,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        allowTaint: true,
      });

      // Create PDF with A4 dimensions
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const imgWidth = 210; // A4 width in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const pageHeight = 297; // A4 height in mm
      let heightLeft = imgHeight;
      let position = 0;

      // Convert canvas to image
      const imgData = canvas.toDataURL('image/png');

      // Add image to PDF, handling multiple pages if needed
      while (heightLeft >= 0) {
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        position -= pageHeight;
        if (heightLeft > 0) {
          pdf.addPage();
        }
      }

      // Generate filename with report name and date
      const fileName = `${report.project.name}_${report.month}-${report.year}.pdf`;
      pdf.save(fileName);
    } catch (err) {
      console.error('Error generating PDF:', err);
      setError('Failed to generate PDF');
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!report) return <div className="alert alert-error">Report not found</div>;

  return (
    <div className="print-preview-page">
      <div className="print-toolbar">
        <div className="toolbar-content">
          <h2>Print Preview</h2>
          <div className="toolbar-buttons">
            <button onClick={handleDownloadPDF} className="btn btn-success">
              ⬇️ Download PDF
            </button>
            <button onClick={() => navigate(`/reports/${reportId}`)} className="btn btn-secondary">
              ← Back to Report
            </button>
          </div>
        </div>
      </div>

      <div className="print-container">
        <PrintableReport report={report} forwardedRef={printRef} />
      </div>
    </div>
  );
}
