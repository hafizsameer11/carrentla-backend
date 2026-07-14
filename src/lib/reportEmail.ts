export function formatInspectionReportEmail(opts: {
  type: 'collection' | 'return';
  reservationRef: string;
  renterFirstName: string;
  renterLastName: string;
  registration: string;
  vehicleModel: string;
  mediaCount: number;
  submittedAt: string;
  sessionId: string;
}): { subject: string; text: string } {
  const label = opts.type === 'collection' ? 'Collection' : 'Return';
  const subject = `${label} inspection submitted — ${opts.reservationRef}`;
  const text = [
    `${label} Inspection Report`,
    '========================',
    '',
    `Reservation: ${opts.reservationRef}`,
    `Renter: ${opts.renterFirstName} ${opts.renterLastName}`,
    `Vehicle: ${opts.registration} — ${opts.vehicleModel}`,
    `Media items: ${opts.mediaCount}`,
    `Submitted: ${opts.submittedAt}`,
    `Report ID: ${opts.sessionId}`,
    '',
    'Full evidence is stored in the Rental Companion system.',
  ].join('\n');
  return { subject, text };
}

export function formatAccidentReportEmail(opts: {
  reference: string;
  reservationRef: string;
  renterFirstName: string;
  renterLastName: string;
  form: Record<string, unknown>;
  mediaCount: number;
  submittedAt: string;
}): { subject: string; text: string } {
  const subject = `Accident report submitted — ${opts.reference}`;
  const lines = [
    'Accident / Damage Claim Report',
    '==============================',
    '',
    `Reference: ${opts.reference}`,
    `Reservation: ${opts.reservationRef}`,
    `Renter: ${opts.renterFirstName} ${opts.renterLastName}`,
    `Media items: ${opts.mediaCount}`,
    `Submitted: ${opts.submittedAt}`,
    '',
    'Incident details:',
    `  Date: ${opts.form.incidentDate ?? '—'}`,
    `  Time: ${opts.form.incidentTime ?? '—'}`,
    `  Location: ${opts.form.incidentLocation ?? '—'}`,
    `  Vehicle reg: ${opts.form.vehicleReg ?? '—'}`,
    `  What happened: ${opts.form.faultNotes ?? '—'}`,
    '',
    'Full report and evidence are stored in the Rental Companion system.',
  ];
  return { subject, text: lines.join('\n') };
}
