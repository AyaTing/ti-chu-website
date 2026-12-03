/**
 * 公司聯絡資訊：聯絡頁與頁尾共用，改這裡就會同時更新。
 * 空字串代表還沒有資料：聯絡頁顯示「—」，頁尾不顯示該欄。
 */
interface Company {
  name: string;
  /** 公司登記名稱（頁尾版權列使用） */
  legalName: string;
  nameEn: string;
  address: string;
  phone: string;
  lineId: string;
  email: string;
  hours: string;
}

export const company: Company = {
  name: '帝筑室內設計',
  legalName: '帝筑室內裝修有限公司',
  nameEn: 'Ti Chu Interior Design',
  address: '',
  phone: '',
  lineId: '',
  email: 'service@tichuint.com',
  hours: '08:00 – 20:00',
};

export interface ContactItem {
  label: string;
  value: string;
  href?: string;
}

/**
 * 依固定順序列出聯絡方式；電話、Email 附可點擊連結。
 * 公司地址、電話、Line ID 目前不公開：之後要顯示，把下面註解掉的那幾行恢復即可。
 */
export const contactItems: ContactItem[] = [
  // { label: '公司地址', value: company.address },
  // { label: '電話', value: company.phone, href: company.phone ? `tel:${company.phone.replace(/[^\d+]/g, '')}` : undefined },
  // { label: 'Line ID', value: company.lineId },
  { label: 'Email', value: company.email, href: company.email ? `mailto:${company.email}` : undefined },
  { label: '營業時間', value: company.hours },
];
