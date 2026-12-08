import { scheduleColors, weekdays, type ScheduleClass, type ScheduleHeading, type scheduleRows } from './schedule-model';

type Rows = ReturnType<typeof scheduleRows>;
type TextLine = { text: string; weight: number; size: number };

const pageWidth = 1440;
const margin = 28;
const timeWidth = 124;
const gridWidth = pageWidth - 2 * margin;
const dayWidth = (gridWidth - timeWidth) / weekdays.length;
const lineHeight = 20;
const rowMinimum = 36;

export async function downloadSchedule(format: 'png' | 'pdf', heading: ScheduleHeading, rows: Rows): Promise<void> {
  const canvas = await renderSchedule(heading, rows);
  if (format === 'pdf') {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'landscape', format: 'a4', compress: true });
    const width = pdf.internal.pageSize.getWidth();
    const height = pdf.internal.pageSize.getHeight();
    const scale = Math.min((width - 16) / canvas.width, (height - 16) / canvas.height);
    const imageWidth = canvas.width * scale;
    const imageHeight = canvas.height * scale;
    pdf.addImage(canvas, 'PNG', (width - imageWidth) / 2, (height - imageHeight) / 2, imageWidth, imageHeight, undefined, 'FAST');
    pdf.save('horario-adne.pdf');
    return;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error('Could not encode schedule')));
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'horario-adne.png';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function renderSchedule(heading: ScheduleHeading, rows: Rows): Promise<HTMLCanvasElement> {
  const logo = new Image();
  logo.src = 'assets/brand/adne-logotipo.png';
  await Promise.all([
    logo.decode(),
    Promise.allSettled([document.fonts.load('400 16px Rubik'), document.fonts.load('600 16px Rubik'),
      document.fonts.load('700 32px Rubik')]),
  ]);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is unavailable');

  const tokens = getComputedStyle(document.documentElement);
  const token = (name: string) => tokens.getPropertyValue(name).trim();
  const white = token('--color-white');
  const deep = token('--color-teal-deep');
  const muted = token('--color-surface-muted');
  const border = token('--color-border-subtle');
  const font = token('--font-family-base');
  const setFont = (size: number, weight: number) => { context.font = `${weight} ${size}px ${font}`; };
  const wrap = (text: string, maxWidth: number, weight: number, size = 15): TextLine[] => {
    setFont(size, weight);
    return wrapText(context, text, maxWidth).map(line => ({ text: line, weight, size }));
  };

  const headerStart = margin + 210;
  const headerWidth = (pageWidth - margin - headerStart - 2 * lineHeight) / 3;
  const details = [
    ['Nombre completo', heading.fullName], ['Carné', heading.studentNumber], ['Carrera', heading.degree],
  ].map(([label, value]) => [...wrap(label, headerWidth, 600), ...wrap(value || '—', headerWidth, 400, 17)]);
  const headerHeight = Math.max(130, 52 + lineHeight * Math.max(...details.map(lines => lines.length)) + 14);
  const tableTop = margin + headerHeight;
  const classLines = new Map<ScheduleClass, TextLine[]>();
  const layout = rows.map(row => {
    const cells = row.cells.map(entry => {
      if (!entry) return null;
      let lines = classLines.get(entry);
      if (!lines) {
        const maxWidth = dayWidth - 32;
        lines = [
          ...wrap(entry.name, maxWidth, 600),
          ...(entry.code ? wrap(`Código: ${entry.code}`, maxWidth, 400) : []),
          ...(entry.room ? wrap(`Aula: ${entry.room}`, maxWidth, 400) : []),
        ];
        classLines.set(entry, lines);
      }
      return { lines, colors: scheduleColors[entry.color] };
    });
    const height = Math.max(rowMinimum, ...cells.map(cell => cell ? 16 + lineHeight * cell.lines.length : 0));
    return { hour: row.hour, cells, height };
  });

  const pageHeight = tableTop + 44 + layout.reduce((height, row) => height + row.height, 0) + margin;
  const scale = Math.min(3, Math.sqrt(15_000_000 / (pageWidth * pageHeight)));
  canvas.width = Math.ceil(pageWidth * scale);
  canvas.height = Math.ceil(pageHeight * scale);
  context.scale(scale, scale);
  context.textBaseline = 'middle';
  const rectangle = (x: number, y: number, width: number, height: number, fill: string) => {
    context.fillStyle = fill;
    context.fillRect(x, y, width, height);
  };
  const write = (text: string, x: number, y: number, size: number, weight: number, color = deep) => {
    setFont(size, weight);
    context.fillStyle = color;
    context.fillText(text, x, y);
  };

  rectangle(0, 0, canvas.width / scale, canvas.height / scale, white);
  const logoWidth = 172;
  context.drawImage(logo, margin, margin, logoWidth, logoWidth * logo.naturalHeight / logo.naturalWidth);
  write('Horario semanal', headerStart, margin + 22, 32, 700);
  details.forEach((lines, index) => lines.forEach((line, lineIndex) =>
    write(line.text, headerStart + index * (headerWidth + lineHeight), margin + 60 + lineIndex * lineHeight,
      line.size, line.weight)));

  rectangle(margin, tableTop, gridWidth, 44, deep);
  context.textAlign = 'center';
  write('Hora', margin + timeWidth / 2, tableTop + 22, 16, 600, white);
  weekdays.forEach((day, index) => write(day, margin + timeWidth + (index + 0.5) * dayWidth, tableTop + 22, 16, 600, white));
  let y = tableTop + 44;
  for (const row of layout) {
    rectangle(margin, y, timeWidth, row.height, muted);
    rectangle(margin, y + row.height - 1, gridWidth, 1, border);
    context.textAlign = 'center';
    write(row.hour, margin + timeWidth / 2, y + row.height / 2, 15, 600);
    context.textAlign = 'left';
    row.cells.forEach((cell, index) => {
      const x = margin + timeWidth + index * dayWidth;
      rectangle(x, y, 1, row.height, border);
      if (!cell) return;
      const cardHeight = 8 + lineHeight * cell.lines.length;
      context.beginPath();
      context.roundRect(x + 4, y + 4, dayWidth - 8, cardHeight, 8);
      context.fillStyle = token(cell.colors.background);
      context.fill();
      context.strokeStyle = deep;
      context.stroke();
      rectangle(x + 9, y + 9, 4, cardHeight - 10, token(cell.colors.accent));
      cell.lines.forEach((line, lineIndex) =>
        write(line.text, x + 18, y + 18 + lineIndex * lineHeight, line.size, line.weight));
    });
    rectangle(margin + gridWidth - 1, y, 1, row.height, border);
    y += row.height;
  }
  return canvas;
}

function wrapText(context: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const candidate = line ? `${line} ${word}` : word;
    if (context.measureText(candidate).width <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (context.measureText(line + character).width > width) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}
