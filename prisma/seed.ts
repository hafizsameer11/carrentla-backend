import bcrypt from 'bcryptjs';

import { prisma } from '../src/lib/prisma';

/**
 * The full set of "What To Do If…" procedures, mirroring the app's bundled XML
 * (rental-companion/assets/procedures/proceduresXml.ts). Seeding all of them
 * keeps the API-served guidance in parity with the offline bundle.
 */
const PROCEDURES = [
  {
    procId: 'puncture',
    title: 'Tyre Puncture',
    subtitle: 'Flat or damaged tyre',
    icon: 'alert-circle-outline',
    xml: `  <procedure id="puncture" icon="alert-circle-outline" title="Tyre Puncture" subtitle="Flat or damaged tyre">
    <step order="1" type="text" title="Move to safety">Move the vehicle safely off the road and switch on your hazard warning lights.</step>
    <step order="2" type="text" title="Turn on hazards">Make sure hazard lights are on and you are visible to other traffic.</step>
    <step order="3" type="image" required="true" title="Photograph the damaged tyre">Take a clear photo of the damaged tyre and surrounding area.</step>
    <step order="4" type="branch-contact" title="Contact the rental company">Call the branch and report the puncture.</step>
    <step order="5" type="confirmation" title="Await instructions">Confirm you have spoken to the rental company and are awaiting recovery or replacement.</step>
  </procedure>`,
  },
  {
    procId: 'breakdown',
    title: 'Vehicle Breakdown',
    subtitle: 'Mechanical failure',
    icon: 'construct-outline',
    xml: `  <procedure id="breakdown" icon="construct-outline" title="Vehicle Breakdown" subtitle="Mechanical failure">
    <step order="1" type="text" title="Move vehicle safely">Pull over to a safe location, away from moving traffic, and switch on hazard lights.</step>
    <step order="2" type="emergency-contact" title="Contact roadside assistance">Call 24/7 roadside recovery for help.</step>
    <step order="3" type="image" required="true" title="Photograph the vehicle">Photograph the vehicle and its location for your records.</step>
    <step order="4" type="notes" title="Describe the problem">Note any warning lights, unusual sounds, or symptoms before the breakdown.</step>
    <step order="5" type="confirmation" title="Submit breakdown report">Confirm and submit your breakdown report.</step>
  </procedure>`,
  },
  {
    procId: 'warning-light',
    title: 'Warning Light',
    subtitle: 'Dashboard warning appeared',
    icon: 'warning-outline',
    xml: `  <procedure id="warning-light" icon="warning-outline" title="Warning Light" subtitle="Dashboard warning appeared">
    <step order="1" type="text" title="Stay calm and assess">Do not panic. Note which warning light has appeared on the dashboard.</step>
    <step order="2" type="image" required="true" title="Photograph the warning light">Take a clear photo of the dashboard showing the warning light.</step>
    <step order="3" type="notes" title="Describe the symptoms">Note when the light appeared and any change in how the vehicle drives.</step>
    <step order="4" type="branch-contact" title="Contact support if required">If the light is red or the vehicle feels unsafe, stop and call the rental company.</step>
    <step order="5" type="confirmation" title="Follow guidance">Confirm you have followed the guidance provided.</step>
  </procedure>`,
  },
  {
    procId: 'lost-keys',
    title: 'Lost Keys',
    subtitle: 'Misplaced vehicle keys',
    icon: 'key-outline',
    xml: `  <procedure id="lost-keys" icon="key-outline" title="Lost Keys" subtitle="Misplaced vehicle keys">
    <step order="1" type="text" title="Confirm vehicle location">Make a note of exactly where the vehicle is parked.</step>
    <step order="2" type="upload" required="true" title="Upload identification">Upload a photo of your driving licence or ID to verify your identity.</step>
    <step order="3" type="branch-contact" title="Request assistance">Contact the rental company to request a replacement key or assistance.</step>
    <step order="4" type="confirmation" title="Await replacement">Confirm you have requested assistance.</step>
  </procedure>`,
  },
  {
    procId: 'stolen',
    title: 'Vehicle Stolen',
    subtitle: 'Theft of vehicle',
    icon: 'shield-outline',
    xml: `  <procedure id="stolen" icon="shield-outline" title="Vehicle Stolen" subtitle="Theft of vehicle">
    <step order="1" type="emergency-contact" title="Contact the police">Call the police immediately to report the theft.</step>
    <step order="2" type="notes" title="Record crime reference">Enter the crime reference number provided by the police.</step>
    <step order="3" type="upload" required="true" title="Upload documentation">Upload any documents or evidence relating to the theft.</step>
    <step order="4" type="branch-contact" title="Notify the rental company">Inform the rental company that the vehicle has been stolen.</step>
    <step order="5" type="confirmation" title="Confirm reported">Confirm you have reported the theft to police and rental company.</step>
  </procedure>`,
  },
  {
    procId: 'wrong-fuel',
    title: 'Wrong Fuel',
    subtitle: 'Misfuelled vehicle',
    icon: 'water-outline',
    xml: `  <procedure id="wrong-fuel" icon="water-outline" title="Wrong Fuel" subtitle="Misfuelled vehicle">
    <step order="1" type="text" title="Stop immediately">Stop the vehicle as soon as you realise. Do not drive any further.</step>
    <step order="2" type="text" title="Do not restart the engine">Do NOT turn on the ignition or restart the engine - this can cause serious damage.</step>
    <step order="3" type="emergency-contact" title="Contact assistance">Call roadside assistance to arrange fuel drainage.</step>
    <step order="4" type="confirmation" title="Await help">Confirm you have contacted assistance and are waiting safely.</step>
  </procedure>`,
  },
  {
    procId: 'extend',
    title: 'Extend Rental',
    subtitle: 'Keep the vehicle longer',
    icon: 'time-outline',
    xml: `  <procedure id="extend" icon="time-outline" title="Extend Rental" subtitle="Keep the vehicle longer">
    <step order="1" type="notes" title="Request extension">Enter the new return date and time you require.</step>
    <step order="2" type="branch-contact" title="Contact the rental company">Call the branch to request the extension and confirm availability.</step>
    <step order="3" type="confirmation" title="Receive confirmation">Confirm you have received approval for the extension.</step>
  </procedure>`,
  },
  {
    procId: 'parking-fine',
    title: 'Parking Fine',
    subtitle: 'Received a penalty notice',
    icon: 'document-text-outline',
    xml: `  <procedure id="parking-fine" icon="document-text-outline" title="Parking Fine" subtitle="Received a penalty notice">
    <step order="1" type="upload" required="true" title="Upload the fine notice">Upload a photo of the parking fine or penalty notice.</step>
    <step order="2" type="notes" title="Submit information">Add any relevant details about the circumstances.</step>
    <step order="3" type="branch-contact" title="Follow guidance">Contact the rental company for guidance on payment or appeal.</step>
    <step order="4" type="confirmation" title="Confirm submitted">Confirm you have submitted the fine information.</step>
  </procedure>`,
  },
  {
    procId: 'damage-charge',
    title: 'Charged for Damage',
    subtitle: 'Dispute an unfair charge',
    icon: 'cash-outline',
    xml: `  <procedure id="damage-charge" icon="cash-outline" title="Charged for Damage" subtitle="Dispute an unfair charge">
    <step order="1" type="text" title="Review collection report">Open your collection report from the Evidence Vault and review the photos.</step>
    <step order="2" type="text" title="Review return report">Open your return report and compare the condition evidence.</step>
    <step order="3" type="notes" title="Compare evidence">Note any photos that prove the damage existed at collection or did not occur.</step>
    <step order="4" type="confirmation" title="Submit dispute request">Confirm and submit your dispute with the supporting evidence.</step>
  </procedure>`,
  },
  {
    procId: 'ooh-return',
    title: 'Out of Hours Return',
    subtitle: 'Returning when branch is closed',
    icon: 'moon-outline',
    xml: `  <procedure id="ooh-return" icon="moon-outline" title="Out of Hours Return" subtitle="Returning when branch is closed">
    <step order="1" type="text" title="Follow return instructions">Park in the designated return area as shown in the branch instructions.</step>
    <step order="2" type="image" required="true" title="Photograph the vehicle">Take photos of the full exterior of the vehicle.</step>
    <step order="3" type="image" required="true" title="Photograph the fuel gauge">Photograph the fuel gauge and odometer.</step>
    <step order="4" type="image" required="true" title="Photograph the key drop box">Photograph the key drop box with the keys being deposited.</step>
    <step order="5" type="confirmation" title="Confirm return">Confirm you have completed the out-of-hours return process.</step>
  </procedure>`,
  },
];

async function main() {
  const branch = await prisma.branch.upsert({
    where: { id: 'branch-man-airport' },
    create: {
      id: 'branch-man-airport',
      name: 'Manchester Airport Branch',
      address: '123 Airport Road, Terminal 2, Manchester, M90 1QX',
      phone: '+15550142890',
      latitude: 53.365,
      longitude: -2.2725,
      openingHours: [
        { label: 'Mon - Fri', value: '07:00 - 22:00' },
        { label: 'Saturday', value: '08:00 - 20:00' },
        { label: 'Sunday', value: '09:00 - 18:00' },
      ],
      returnInstructions: [
        'Enter the car park and follow signs for Rental Returns.',
        'Park in a bay marked for your rental company.',
        'Complete your return inspection in the app before leaving.',
      ],
      keyDropInstructions: 'Drop the keys into the secure key box beside the branch entrance.',
      outOfHoursInstructions:
        'If the branch is closed, photograph the full vehicle, fuel gauge and odometer, then place the keys in the secure key drop box.',
    },
    update: {},
  });

  const vehicle = await prisma.vehicle.upsert({
    where: { registration: 'AB23 XYZ' },
    create: { registration: 'AB23 XYZ', make: 'Toyota', model: 'Corolla', colour: 'Silver', year: '2023' },
    update: {},
  });

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const customer = await prisma.customer.upsert({
    where: { email: 'james.mitchell@email.com' },
    create: {
      name: 'James Mitchell',
      email: 'james.mitchell@email.com',
      phone: '+44 7700 900123',
      licenceNumber: 'MITHE901234AB9CD',
      passwordHash,
    },
    update: {},
  });

  await prisma.booking.upsert({
    where: { reference: 'RC-2025-0847' },
    create: {
      reference: 'RC-2025-0847',
      customerId: customer.id,
      vehicleId: vehicle.id,
      branchId: branch.id,
      startDate: new Date(),
      endDate: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    },
    update: {},
  });

  await prisma.adminUser.upsert({
    where: { email: 'admin@rentalcompanion.app' },
    create: { name: 'Admin', email: 'admin@rentalcompanion.app', passwordHash: await bcrypt.hash('Admin123!', 10) },
    update: {},
  });

  for (const p of PROCEDURES) {
    await prisma.procedureDefinition.upsert({
      where: { procId: p.procId },
      create: p,
      update: { xml: p.xml, title: p.title, subtitle: p.subtitle, icon: p.icon },
    });
  }

  const existingAd = await prisma.adSlot.findFirst({ where: { placement: 'HOME' } });
  if (!existingAd) {
    await prisma.adSlot.create({
      data: {
        placement: 'HOME',
        title: 'Excess Insurance from £3.99/day',
        subtitle: 'Reduce your damage liability to zero',
        ctaLabel: 'Get covered',
        targetUrl: 'https://example.com/insurance',
        sponsor: 'RentalCover',
        active: true,
      },
    });
  }

  await prisma.broker.upsert({
    where: { code: '12345' },
    create: {
      code: '12345',
      name: 'Test Broker Ltd',
      emailAddress: 'agent@testbroker.com',
      detailsEmailAddress: 'details@testbroker.com',
      logoUrl: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=640&h=160&fit=crop',
      logoWidth: 320,
      logoHeight: 80,
      active: true,
    },
    update: {
      name: 'Test Broker Ltd',
      emailAddress: 'agent@testbroker.com',
      detailsEmailAddress: 'details@testbroker.com',
      logoUrl: 'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=640&h=160&fit=crop',
      logoWidth: 320,
      logoHeight: 80,
      active: true,
    },
  });

  await prisma.broker.upsert({
    where: { code: '99999' },
    create: {
      code: '99999',
      name: 'No Broker / Direct',
      emailAddress: 'direct@rentalcompanion.app',
      detailsEmailAddress: 'direct@rentalcompanion.app',
      logoUrl: null,
      logoWidth: 320,
      logoHeight: 80,
      active: true,
    },
    update: {
      name: 'No Broker / Direct',
      emailAddress: 'direct@rentalcompanion.app',
      detailsEmailAddress: 'direct@rentalcompanion.app',
      active: true,
    },
  });

  console.log('Seed complete. Customer: james.mitchell@email.com / Password123!  Admin: admin@rentalcompanion.app / Admin123!');
  console.log('Test broker codes: 12345 (Test Broker), 99999 (No Broker / Direct)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
