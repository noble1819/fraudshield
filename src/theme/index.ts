export const colors = {
  ink: '#061018',
  inkElevated: '#0C1A24',
  inkSoft: '#132533',
  line: '#1E3A4A',
  mist: '#8BA3B5',
  foam: '#E8F2F6',
  signal: '#2EE6A6',
  signalDim: '#1A9F74',
  alert: '#FF6B4A',
  warn: '#F0B429',
  info: '#3DB8FF',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(6, 16, 24, 0.72)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radii = {
  sm: 8,
  md: 14,
  lg: 22,
  xl: 28,
};

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMed: 'SpaceGrotesk_500Medium',
  body: 'DMSans_400Regular',
  bodyMed: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
};

export const categoryLabels: Record<string, string> = {
  phishing: 'Phishing',
  otp_scam: 'OTP / bank scam',
  loan_scam: 'Loan scam',
  kyc_fraud: 'KYC fraud',
  prize_scam: 'Prize scam',
  impersonation: 'Impersonation',
  spam: 'Spam',
  unknown: 'Suspicious',
};

export const categoryColors: Record<string, string> = {
  phishing: colors.info,
  otp_scam: colors.alert,
  loan_scam: colors.warn,
  kyc_fraud: colors.alert,
  prize_scam: colors.warn,
  impersonation: colors.info,
  spam: colors.mist,
  unknown: colors.mist,
};
