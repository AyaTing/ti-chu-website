import type { NavItem } from "@/config/navigation";

/**
 * 判斷導航項目是否為 active 狀態
 */
export const isNavItemActive = (
  item: NavItem,
  currentPath: string,
): boolean => {
  // 正式網站的網址結尾有斜線（/about/），比對前先去掉
  const path = currentPath.length > 1 ? currentPath.replace(/\/+$/, "") : currentPath;
  return item.exact ? path === item.href : path.startsWith(item.href);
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
    : [...baseClasses, "text-gray-500", "hover:text-brand-dark"];
};
