import type { NavItem } from "@/config/navigation";

/**
 * 判斷導航項目是否為 active 狀態
 */
export const isNavItemActive = (
  item: NavItem,
  currentPath: string,
): boolean => {
  // 網址與連結都可能帶或不帶結尾斜線（/about、/about/），比對前統一去掉
  const strip = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  const path = strip(currentPath);
  const href = strip(item.href);
  return item.exact ? path === href : path === href || path.startsWith(`${href}/`);
};

/**
 * 產生導航連結的 class 名稱
 */
export const getNavLinkClasses = (
  item: NavItem,
  currentPath: string,
): string[] => {
  const baseClasses = ["transition-all", "duration-300"];
  return isNavItemActive(item, currentPath)
    ? [...baseClasses, "font-bold", "text-brand-dark", "scale-110"]
    : [...baseClasses, "text-gray-500", "hover:text-brand-dark", "hover:underline", "underline-offset-8", "decoration-2", "decoration-brand-soft"];
};
