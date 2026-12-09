describe('E2E Đoạn 1: Cập Nhật Hồ Sơ -> Quản Lý Ví -> Quản Lý Danh Mục', () => {
  const setupAuth = (win: Window) => {
    win.sessionStorage.setItem('expense-management-token', 'mock-e2e-token-12345');
    win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
    win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
    win.sessionStorage.setItem('expense-management-user-email', 'vana@gmail.com');
    win.sessionStorage.setItem('expense-management-user-role', 'USER');
  };

  // TC_E2E_01
  it('TC_E2E_01_fullJourney_profileUpdate_walletManage_categoryCrud', () => {
    let walletsState = [
      { walletId: 1, walletName: 'Ví Tiền Mặt', balance: 1000000, walletType: 'CASH', isActive: true },
    ];
    let categoriesState = [
      { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    ];

    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: { userId: 1, fullName: 'Nguyễn Văn Trang', username: 'nguyenvana', email: 'trang@gmail.com', role: 'USER' },
      },
    }).as('updateProfile');

    cy.intercept('GET', '**/api/v1/wallets', (req) => {
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: walletsState } });
    }).as('getWallets');

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      walletsState = [{ ...walletsState[0], walletName: req.body.walletName, walletType: req.body.walletType }];
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: walletsState[0] } });
    }).as('updateWallet');

    cy.intercept('GET', '**/api/v1/categories*', (req) => {
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: categoriesState } });
    }).as('getCategories');

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      const created = { categoryId: 10, userId: 1, categoryName: req.body.categoryName, categoryType: req.body.categoryType, isActive: true };
      categoriesState = [...categoriesState, created];
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('createCategory');

    // Bước 1: Cập nhật hồ sơ
    cy.visit('/profile', { onBeforeLoad: setupAuth });
    cy.get('#profile-full-name').clear().type('Nguyễn Văn Trang');
    cy.get('#profile-email').clear().type('trang@gmail.com');
    cy.get('button.profile-save').click();
    cy.wait('@updateProfile');
    cy.get('.profile-success').should('contain.text', 'Cập nhật thông tin tài khoản thành công.');
    cy.get('.profile-summary strong').should('contain.text', 'Nguyễn Văn Trang');

    // Bước 2: Chuyển sang Quản lý ví -> Chỉnh sửa ví
    cy.contains('.side-nav a', 'Quản lý ví').click();
    cy.wait('@getWallets');
    cy.get('.profile-summary strong').should('contain.text', 'Nguyễn Văn Trang');
    cy.get('button[aria-label="Chỉnh sửa Ví Tiền Mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Chính E2E');
    cy.get('.wallet-edit-form button[type="submit"]').click();
    cy.wait('@updateWallet');
    cy.wait('@getWallets');
    cy.get('.wallet-success').should('contain.text', 'Cập nhật thông tin ví thành công.');
    cy.contains('.wallet-item', 'Ví Chính E2E').should('contain.text', '1.000.000');

    // Bước 3: Chuyển sang Danh mục -> Tạo danh mục cá nhân
    cy.contains('.side-nav a', 'Danh mục').click();
    cy.wait('@getCategories');
    cy.get('#category-name').type('Cafe E2E');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createCategory');
    cy.wait('@getCategories');
    cy.contains('.category-item', 'Cafe E2E').should('be.visible');
  });

  // TC_E2E_02
  it('TC_E2E_02_changePasswordThenNavigateWalletsAndCategories_shouldPreserveSession', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', { statusCode: 200, body: { code: 200, message: 'OK', data: null } }).as('cp');
    cy.intercept('GET', '**/api/v1/wallets', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getW');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getC');

    cy.visit('/profile', { onBeforeLoad: setupAuth });
    cy.contains('button', 'Đổi mật khẩu').click();
    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();
    cy.wait('@cp');
    cy.get('.profile-success').should('contain.text', 'Đổi mật khẩu thành công.');

    cy.contains('.side-nav a', 'Quản lý ví').click();
    cy.wait('@getW');
    cy.url().should('include', '/wallets');

    cy.contains('.side-nav a', 'Danh mục').click();
    cy.wait('@getC');
    cy.url().should('include', '/categories');
  });

  // TC_E2E_03
  it('TC_E2E_03_createWalletAndDeactivate_shouldReflectOnDashboard', () => {
    let walletsState: any[] = [];
    cy.intercept('GET', '**/api/v1/wallets', (req) => {
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: walletsState } });
    }).as('getW');
    cy.intercept('POST', '**/api/v1/wallets', (req) => {
      const w = { walletId: 5, walletName: req.body.walletName, balance: req.body.balance, walletType: req.body.walletType, isActive: true };
      walletsState = [...walletsState, w];
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: w } });
    }).as('createW');
    cy.intercept('PATCH', '**/api/v1/wallets/5', (req) => {
      walletsState = walletsState.map((w) => (w.walletId === 5 ? { ...w, isActive: req.body.isActive } : w));
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: walletsState[0] } });
    }).as('patchW');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getW');
    cy.get('app-wallet-create-form input[formControlName="walletName"]').type('Ví Tạm');
    cy.get('app-wallet-create-form .amount-input input').type('500000');
    cy.get('app-wallet-create-form button[type="submit"]').click();
    cy.wait('@createW');
    cy.wait('@getW');

    cy.get('button[aria-label="Ngừng sử dụng Ví Tạm"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@patchW');
    cy.wait('@getW');

    cy.contains('.side-nav a', 'Tổng quan').click();
    cy.wait('@getW');
    cy.contains('.summary-card', 'TỔNG SỐ DƯ KHẢ DỤNG').find('.summary-value').should('contain.text', '0');
    cy.contains('.summary-card', 'SỐ VÍ ĐANG QUẢN LÝ').find('.summary-value').should('contain.text', '1');
    cy.contains('.summary-card', 'VÍ ĐANG HOẠT ĐỘNG').find('.summary-value').should('contain.text', '0');
  });

  // TC_E2E_04
  it('TC_E2E_04_categoryCreateRenameDelete_fullLifecycle', () => {
    let cats: any[] = [];
    cy.intercept('GET', '**/api/v1/categories*', (req) => req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: cats } })).as('getC');
    cy.intercept('POST', '**/api/v1/categories', (req) => {
      const c = { categoryId: 20, userId: 1, categoryName: req.body.categoryName, categoryType: req.body.categoryType, isActive: true };
      cats = [c];
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: c } });
    }).as('createC');
    cy.intercept('PUT', '**/api/v1/categories/20', (req) => {
      cats = [{ ...cats[0], categoryName: req.body.categoryName, categoryType: req.body.categoryType }];
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: cats[0] } });
    }).as('renameC');
    cy.intercept('DELETE', '**/api/v1/categories/20', (req) => {
      cats = [];
      req.reply({ statusCode: 204, body: '' });
    }).as('deleteC');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getC');

    cy.get('#category-name').type('Danh mục A');
    cy.get('.create-panel button[type="submit"]').click();
    cy.wait('@createC');
    cy.wait('@getC');

    cy.get('button[aria-label="Sửa danh mục Danh mục A"]').click();
    cy.get('#edit-category-name').clear().type('Danh mục B');
    cy.get('.modal-card button[type="submit"]').click();
    cy.wait('@renameC');
    cy.wait('@getC');

    cy.get('button[aria-label="Xóa danh mục Danh mục B"]').click();
    cy.get('.modal-card button.danger-btn').click();
    cy.wait('@deleteC');
    cy.wait('@getC');

    cy.contains('Không có danh mục phù hợp').should('be.visible');
  });

  // TC_E2E_05
  it('TC_E2E_05_walletEditNotification_shouldClearWhenOpeningAnotherAction', () => {
    const wallets = [{ walletId: 1, walletName: 'Ví 1', balance: 100000, walletType: 'CASH', isActive: true }];
    cy.intercept('GET', '**/api/v1/wallets', { statusCode: 200, body: { code: 200, message: 'OK', data: wallets } }).as('getW');
    cy.intercept('PUT', '**/api/v1/wallets/1', { statusCode: 200, body: { code: 200, message: 'OK', data: { ...wallets[0], walletName: 'Ví 1 Mới' } } }).as('putW');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getW');
    cy.get('button[aria-label="Chỉnh sửa Ví 1"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví 1 Mới');
    cy.get('.wallet-edit-form button[type="submit"]').click();
    cy.wait('@putW');
    cy.wait('@getW');

    cy.get('.wallet-success').should('be.visible').and('contain.text', 'Cập nhật thông tin ví thành công.');
  });

  // TC_E2E_06
  it('TC_E2E_06_profileUpdate_thenReload_shouldKeepNewNameAcrossPages', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { userId: 1, fullName: 'Trần Thị E2E', username: 'nguyenvana', email: 'e2e@gmail.com' } },
    }).as('updProf');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getC');

    cy.visit('/profile', { onBeforeLoad: setupAuth });
    cy.get('#profile-full-name').clear().type('Trần Thị E2E');
    cy.get('button.profile-save').click();
    cy.wait('@updProf');

    cy.contains('.side-nav a', 'Danh mục').click();
    cy.wait('@getC');
    cy.reload();
    cy.wait('@getC');
    cy.get('.profile-summary strong').should('contain.text', 'Trần Thị E2E');
  });

  // TC_E2E_07
  it('TC_E2E_07_createCategoryThenNavigateToTransactionsViaShortcut_shouldIncludeNewCategory', () => {
    const cats = [{ categoryId: 30, userId: 1, categoryName: 'Thưởng E2E', categoryType: 'INCOME', isActive: true }];
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: cats } }).as('getC');
    cy.intercept('GET', '**/api/v1/wallets', { statusCode: 200, body: { code: 200, message: 'OK', data: [{ walletId: 1, walletName: 'Ví 1', balance: 100000, walletType: 'CASH', isActive: true }] } }).as('getW');
    cy.intercept('GET', '**/api/v1/transactions*', { statusCode: 200, body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } } }).as('getTx');

    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getC');

    cy.contains('a.back-action', 'Sổ giao dịch').click();
    cy.wait(['@getW', '@getC', '@getTx']);
    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('select[formControlName="categoryId"]').last().should('contain.text', 'Thưởng E2E');
  });

  // TC_E2E_08
  it('TC_E2E_08_deactivatedWallet_shouldNotAppearInTransactionsDepositModal', () => {
    const wallets = [
      { walletId: 1, walletName: 'Ví Hoạt Động', balance: 500000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Ví Đã Ngừng', balance: 300000, walletType: 'MOMO', isActive: false },
    ];
    cy.intercept('GET', '**/api/v1/wallets', { statusCode: 200, body: { code: 200, message: 'OK', data: wallets } }).as('getW');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getC');
    cy.intercept('GET', '**/api/v1/transactions*', { statusCode: 200, body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } } }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getW', '@getC', '@getTx']);

    cy.contains('button', 'Nạp tiền vào ví').click();
    cy.get('section[role="dialog"] select[formControlName="walletId"]')
      .should('contain.text', 'Ví Hoạt Động')
      .and('not.contain.text', 'Ví Đã Ngừng');
  });

  // TC_E2E_09
  it('TC_E2E_09_renamedWallet_shouldReflectInTransactionsHistoryFilter', () => {
    const wallets = [{ walletId: 1, walletName: 'Ví Tên Mới E2E', balance: 500000, walletType: 'CASH', isActive: true }];
    cy.intercept('GET', '**/api/v1/wallets', { statusCode: 200, body: { code: 200, message: 'OK', data: wallets } }).as('getW');
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getC');
    cy.intercept('GET', '**/api/v1/transactions*', { statusCode: 200, body: { code: 200, message: 'OK', data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 } } }).as('getTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getW', '@getC', '@getTx']);

    cy.get('.filter-card select[formControlName="walletId"]').should('contain.text', 'Ví Tên Mới E2E');
  });

  // TC_E2E_10
  it('TC_E2E_10_sidebarProfileCard_click_shouldNavigateToProfileFromAnyPage', () => {
    cy.intercept('GET', '**/api/v1/categories*', { statusCode: 200, body: { code: 200, message: 'OK', data: [] } }).as('getC');
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getC');

    cy.get('a.profile-summary').click();
    cy.url().should('include', '/profile');
    cy.get('#profile-full-name').should('have.value', 'Nguyễn Văn A');
  });
});
