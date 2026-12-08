import { jsPDF } from 'jspdf';
import { autoTable, type RowInput } from 'jspdf-autotable';
import type { CalendarEntry, Course, Term } from '../core/academic.service';
import { formatDate } from '../core/academic-dates';

const points = new Intl.NumberFormat('es-CR', { maximumFractionDigits: 2 });
const margin = 14;
const ink = '#033E44';

export function createTermReport(term: Term, courses: readonly Course[], evaluations: readonly CalendarEntry[]): jsPDF {
  const report = new jsPDF({ format: 'a4', compress: true, putOnlyUsedFonts: true });
  const width = report.internal.pageSize.getWidth();
  const height = report.internal.pageSize.getHeight();
  const contentWidth = width - margin * 2;
  const byCourse = new Map<string, CalendarEntry[]>();
  for (const evaluation of evaluations) {
    const entries = byCourse.get(evaluation.courseId);
    if (entries) entries.push(evaluation);
    else byCourse.set(evaluation.courseId, [evaluation]);
  }

  const rows: RowInput[] = [];
  for (const course of courses) {
    const label = course.code ? `${course.name} (${course.code})` : course.name;
    const entries = byCourse.get(course.id);
    if (!entries?.length) {
      rows.push([label, 'Sin evaluaciones registradas', '-', '-', '-']);
      continue;
    }
    for (const entry of entries) {
      rows.push([
        label,
        entry.title + '\n' + entry.categoryName,
        formatDate(entry.dueDate),
        entry.earnedPoints === null ? 'Pendiente' : points.format(entry.earnedPoints),
        points.format(entry.totalPoints),
      ]);
    }
  }
  if (!rows.length) rows.push([{ content: 'No hay cursos registrados para este ciclo.', colSpan: 5 }]);

  report.setProperties({ title: 'ADNE - Reporte del semestre' });
  report.setTextColor(ink).setFont('helvetica', 'bold').setFontSize(11).text('ADNE', margin, 17);
  report.setFontSize(22).text('Reporte del semestre', margin, 28);
  report.setFont('helvetica', 'normal').setFontSize(13);
  const termLines: string[] = report.splitTextToSize(term.name, contentWidth);
  report.text(termLines, margin, 38);
  const datesY = 38 + termLines.length * 6;
  report.setFontSize(10).text(`${formatDate(term.startDate)} al ${formatDate(term.endDate)}`, margin, datesY);

  autoTable(report, {
    startY: datesY + 6,
    margin,
    head: [['Curso', 'Evaluación y rubro', 'Fecha', 'Puntos obtenidos', 'Puntos posibles']],
    body: rows,
    rowPageBreak: 'avoid',
    styles: { fontSize: 9, cellPadding: 2.5, textColor: ink, valign: 'top' },
    headStyles: { fillColor: ink, textColor: '#FFFFFF' },
    alternateRowStyles: { fillColor: '#F4FAFB' },
    columnStyles: {
      2: { cellWidth: 31 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 23, halign: 'right' },
    },
  });

  const pages = report.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    report.setPage(page).setTextColor(ink).setFont('helvetica', 'normal').setFontSize(9);
    report.text(`Página ${page} de ${pages}`, width - margin, height - 7, { align: 'right' });
  }
  return report;
}
