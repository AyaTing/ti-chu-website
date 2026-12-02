/**
 * 公司聯絡資訊：聯絡頁與頁尾共用，改這裡就會同時更新。
 * 空字串代表還沒有資料：聯絡頁顯示「—」，頁尾不顯示該欄。
 */
export const company = {
  name: '帝筑室內設計',
  nameEn: 'Ti Chu Interior Design',
  address: '',
  phone: '',
  lineId: '',
  email: '',
  hours: '',
} as const;
