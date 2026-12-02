import { BadRequestException } from '@nestjs/common';

export const PDF_CONTENT_TYPE = 'application/pdf';

const PDF_SIGNATURE = '%PDF-';
const PDF_HEADER_WINDOW = 1024;

export function assertPdf(buffer: Buffer): void {
  const header = buffer.subarray(0, PDF_HEADER_WINDOW).toString('latin1');
  if (!header.includes(PDF_SIGNATURE)) {
    throw new BadRequestException('Only PDF files are allowed');
  }
}
