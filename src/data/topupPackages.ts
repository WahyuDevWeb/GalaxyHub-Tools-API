export interface TopUpPackage {
  id: 'plus' | 'pro' | 'max';
  name: string;
  tag: string;
  limitAmount: number;
  priceIdr: number;
  priceLabel: string;
  perks: string[];
  highlight?: boolean;
}

export const TOPUP_PACKAGES: TopUpPackage[] = [
  {
    id: 'plus',
    name: 'Paket Plus',
    tag: 'STARTER',
    limitAmount: 3000,
    priceIdr: 10800,
    priceLabel: 'Rp 10.800',
    perks: [
      '3.000 Limit Request API',
      'Pakai 1 Jalur API Key Admin (/home)',
      'Bebas Ubah API Key Bot Pribadi',
      'Support Live Chat & AI 24 Jam',
    ],
  },
  {
    id: 'pro',
    name: 'Paket Pro',
    tag: 'POPULER',
    limitAmount: 5000,
    priceIdr: 15800,
    priceLabel: 'Rp 15.800',
    highlight: true,
    perks: [
      '5.000 Limit Request API',
      'Hemat Lebih Banyak per Request',
      'Pakai 1 Jalur API Key Admin (/home)',
      'Prioritas Proses Konfirmasi Admin',
    ],
  },
  {
    id: 'max',
    name: 'Paket Max',
    tag: 'SULTAN',
    limitAmount: 10000,
    priceIdr: 20800,
    priceLabel: 'Rp 20.800',
    perks: [
      '10.000 Limit Request API',
      'Paling Hemat untuk Bot WA Skala Besar',
      'Pakai 1 Jalur API Key Admin (/home)',
      'Akses Penuh 145+ Endpoint & Update',
    ],
  },
];

export const PAYMENT_METHODS = {
  seabank: {
    id: 'seabank',
    bankName: 'SeaBank',
    accountNumber: '901590547224',
    accountHolder: 'Wahyu Ramadhan',
    status: 'active' as const,
  },
  qris: {
    id: 'qris',
    name: 'QRIS Otomatis 24 Jam',
    status: 'maintenance' as const,
  },
};
