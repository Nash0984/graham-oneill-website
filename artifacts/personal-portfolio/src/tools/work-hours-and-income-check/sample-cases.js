// Three fictional people for the work hours and income check. Every name, employer and amount is made up.
// Money in pay records is cents; household costs for the SNAP benefit are whole dollars a month, as the
// rules engine takes them.

export const SAMPLE_CASES = [
  {
    id: 'part-time-worker-maryland',
    title: 'Part-time worker, age 52',
    summary: 'Lives alone in Maryland. Hours rise and fall from month to month, and one month without a home.',
    jurisdiction: 'MD',
    age: 52,
    reportedMonthlyIncome: 540,
    income: {
      employerRecord: {
        employer: 'Harbor Street Grocery (fictional)',
        recordId: 'sample-employer-record-1',
        payFrequency: 'monthly',
        payments: [{ payDate: '2027-01-29', periodStart: '2027-01-01', periodEnd: '2027-01-31', grossCents: 54000, hours: 60 }],
      },
      payStubs: {
        employer: 'Harbor Street Grocery (fictional)',
        recordId: 'sample-pay-stub-1',
        payFrequency: 'monthly',
        payments: [{ payDate: '2027-01-29', periodStart: '2027-01-01', periodEnd: '2027-01-31', grossCents: 54000, hours: 60 }],
      },
    },
    snap: {
      benefitDate: '2027-02-01',
      household: { householdSize: 1, shelterCosts: 900 },
      timeLimitMonths: [
        { month: '2026-09', hours: 82, note: 'Worked 82 hours.' },
        { month: '2026-10', hours: 40, note: 'Worked 40 hours.' },
        { month: '2026-11', hours: 0, exemptions: ['homeless'], note: 'No work. Homeless all month.' },
        { month: '2026-12', hours: 85, note: 'Worked 85 hours.' },
      ],
    },
    medicaid: {
      checkType: 'applicant',
      applicationMonth: '2027-02',
      seasonalWorker: false,
      months: [
        { month: '2026-11', workHours: 0, monthlyIncomeCents: 0 },
        { month: '2026-12', workHours: 85, monthlyIncomeCents: 76500 },
        { month: '2027-01', workHours: 60, monthlyIncomeCents: 54000 },
      ],
    },
  },
  {
    id: 'parent-twice-monthly-pay',
    title: 'Parent of two children, age 41',
    summary: 'A household of three in Maryland, paid twice a month. The pay stubs need a person to check them.',
    jurisdiction: 'MD',
    age: 41,
    reportedMonthlyIncome: 2000,
    income: {
      employerRecord: null,
      payStubs: {
        employer: 'Northside Clinic (fictional)',
        recordId: 'sample-pay-stub-2',
        payFrequency: 'semimonthly',
        payments: [
          { payDate: '2027-01-15', periodStart: '2027-01-01', periodEnd: '2027-01-15', grossCents: 100000, hours: 64 },
          { payDate: '2027-01-31', periodStart: '2027-01-16', periodEnd: '2027-01-31', grossCents: 100000, hours: 64 },
        ],
      },
    },
    snap: {
      benefitDate: '2027-02-01',
      household: { householdSize: 3, dependentCare: 200, shelterCosts: 1200 },
      timeLimitMonths: [
        { month: '2026-12', hours: 128, exemptions: ['child_under_14'], note: 'Children aged 6 and 9 live in the household.' },
        { month: '2027-01', hours: 128, exemptions: ['child_under_14'], note: 'Children aged 6 and 9 live in the household.' },
      ],
    },
    medicaid: {
      checkType: 'applicant',
      applicationMonth: '2027-02',
      exclusions: [{ code: 'parent_or_caretaker' }],
      months: [],
    },
  },
  {
    id: 'renewal-nebraska-conflict',
    title: 'Renewal with a pay mismatch, age 30',
    summary: 'Lives alone in Nebraska. Reported less pay than the employer record shows, and mixes work with volunteering.',
    jurisdiction: 'NE',
    age: 30,
    reportedMonthlyIncome: 1100,
    income: {
      employerRecord: {
        employer: 'Platte Valley Freight (fictional)',
        recordId: 'sample-employer-record-3',
        payFrequency: 'biweekly',
        payments: [
          { payDate: '2026-11-13', periodStart: '2026-10-31', periodEnd: '2026-11-13', grossCents: 57600, hours: 32 },
          { payDate: '2026-11-27', periodStart: '2026-11-14', periodEnd: '2026-11-27', grossCents: 57600, hours: 32 },
        ],
      },
      payStubs: null,
    },
    snap: {
      benefitDate: '2026-12-01',
      household: { householdSize: 1, shelterCosts: 700 },
      timeLimitMonths: [
        { month: '2026-09', hours: 85, note: 'Worked 85 hours.' },
        { month: '2026-10', hours: 82, note: 'Worked 82 hours.' },
        { month: '2026-11', hours: 64, note: 'Worked 64 hours. Volunteer hours are not listed as a qualifying activity here.' },
      ],
    },
    medicaid: {
      checkType: 'renewal',
      renewalMonth: '2026-12',
      reviewPeriodStart: '2026-11',
      seasonalWorker: false,
      months: [
        { month: '2026-11', workHours: 64, communityServiceHours: 20, monthlyIncomeCents: 115200 },
      ],
    },
  },
];

export const sampleCaseById = (id) => SAMPLE_CASES.find((item) => item.id === id) ?? null;
