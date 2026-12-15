import * as fs from 'fs';
import { writeJsonFileSync } from '../../src/vendor/json-backup/writeJsonFileSync';
import { DATA_PATHS } from '../../src/constants';

// Admin menu item interface
export interface AdminMenuItem {
  id: string;
  text: string;
  icon: string;
  url: string;
  active?: boolean;
}

// Admin menu interface
export interface AdminMenu {
  menu: AdminMenuItem[];
}

export class AdminMenuService {
  private static instance: AdminMenuService;
  private menuData!: AdminMenu;

  private constructor() {}

  public static getInstance(): AdminMenuService {
    if (!AdminMenuService.instance) {
      AdminMenuService.instance = new AdminMenuService();
    }
    return AdminMenuService.instance;
  }

  /**
   * Load admin menu from JSON file
   */
  public loadAdminMenu(): AdminMenu {
    if (this.menuData) {
      return this.menuData;
    }

    try {
      const menuPath = DATA_PATHS.ADMIN_MENU_FILE;
      const menuContent = fs.readFileSync(menuPath, 'utf8');
      this.menuData = JSON.parse(menuContent);
      if (this.ensureInquiriesItem(this.menuData)) {
        writeJsonFileSync(menuPath, `${JSON.stringify(this.menuData, null, 2)}\n`);
      }
      return this.menuData;
    } catch (error) {
      console.error('Error loading admin menu:', error);
      // Return default menu if file not found
      const defaultMenu: AdminMenu = {
        menu: [
          {
            id: 'dashboard',
            text: 'Dashboard',
            icon: 'fa fa-laptop',
            url: '/admin/dashboard',
            active: true
          }
        ]
      };
      this.menuData = defaultMenu;
      return defaultMenu;
    }
  }

  /**
   * Live menu data is not replaced on deploy, so add Inquiries when an older file lacks it.
   */
  private ensureInquiriesItem(menu: AdminMenu): boolean {
    if (menu.menu.some((item) => item.url === '/admin/inquiries')) {
      return false;
    }
    const inquiries: AdminMenuItem = {
      id: 'inquiries',
      text: 'Inquiries',
      icon: 'fa fa-envelope',
      url: '/admin/inquiries'
    };
    const dashboardIndex = menu.menu.findIndex((item) => item.id === 'dashboard');
    menu.menu.splice(dashboardIndex >= 0 ? dashboardIndex + 1 : 0, 0, inquiries);
    return true;
  }

  /**
   * Get menu items
   */
  public getMenuItems(): AdminMenuItem[] {
    const menu = this.loadAdminMenu();
    return menu.menu;
  }

  /**
   * Set active menu item by URL
   */
  public setActiveMenuItem(currentUrl: string): void {
    const menu = this.loadAdminMenu();
    menu.menu.forEach(item => {
      item.active = item.url === currentUrl;
    });
  }

  /**
   * Get active menu item
   */
  public getActiveMenuItem(): AdminMenuItem | null {
    const menu = this.loadAdminMenu();
    return menu.menu.find(item => item.active) || null;
  }
}
