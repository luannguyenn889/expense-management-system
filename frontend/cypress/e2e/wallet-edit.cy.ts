describe('U2.3: E2E Automation Test - Chỉnh Sửa Thông Tin Ví', () => {
  const initialWallets = [
    { walletId: 1, walletName: 'Ví tiền mặt', balance: 500000, walletType: 'CASH', isActive: true },
    { walletId: 2, walletName: 'Ví Vietcombank', balance: 2000000, walletType: 'BANK_ACCOUNT', isActive: true },
    { walletId: 3, walletName: 'Ví MoMo', balance: 300000, walletType: 'MOMO', isActive: true },
    { walletId: 4, walletName: 'Ví tạm ngưng', balance: 150000, walletType: 'CASH', isActive: false },
  ];

  const setupAuth = (win: Window) => {
    win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
    win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
    win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
  };

  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'Lấy danh sách ví thành công', data: initialWallets },
    }).as('getWallets');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
  });

  // =========================================================
  // NHÓM 1: MỞ HỘP THOẠI & HIỂN THỊ DỮ LIỆU BAN ĐẦU
  // =========================================================

  // TC_U2.3_01
  it('TC_U2.3_01_openEditDialog_shouldDisplayTitleAndSelectedWalletName', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();

    cy.get('#wallet-edit-title').should('be.visible').and('contain.text', 'Chỉnh sửa thông tin ví');
    cy.get('.wallet-action-dialog .wallet-dialog-wallet-name').should('contain.text', 'Ví tiền mặt');
  });

  // TC_U2.3_02
  it('TC_U2.3_02_openEditDialog_forCashWallet_shouldPreFillNameAndType', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();

    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví tiền mặt');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'CASH');
  });

  // TC_U2.3_03
  it('TC_U2.3_03_openEditDialog_forBankWallet_shouldPreFillNameAndType', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví Vietcombank"]').click();

    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví Vietcombank');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'BANK_ACCOUNT');
  });

  // TC_U2.3_04
  it('TC_U2.3_04_openEditDialog_forMomoWallet_shouldPreFillNameAndType', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví MoMo"]').click();

    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví MoMo');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'MOMO');
  });

  // TC_U2.3_05
  it('TC_U2.3_05_openEditDialog_shouldNotAllowEditingBalanceDirectly', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();

    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('exist');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('exist');
    cy.get('.wallet-edit-form input[formControlName="balance"]').should('not.exist');
    cy.get('.wallet-edit-form input[inputmode="numeric"]').should('not.exist');
  });

  // TC_U2.3_06
  it('TC_U2.3_06_openEditDialog_forInactiveWallet_shouldStillOpenWithCorrectData', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tạm ngưng"]').click();

    cy.get('#wallet-edit-title').should('be.visible');
    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví tạm ngưng');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'CASH');
  });

  // =========================================================
  // NHÓM 2: ĐÓNG / HỦY MODAL & KHÔI PHỤC DỮ LIỆU
  // =========================================================

  // TC_U2.3_07
  it('TC_U2.3_07_editDialog_clickCancel_shouldCloseWithoutCallingApi', () => {
    cy.intercept('PUT', '**/api/v1/wallets/*').as('updateWallet');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Tên Nháp');
    cy.get('.wallet-edit-form button[type="button"]').contains('Hủy').click();

    cy.get('#wallet-edit-title').should('not.exist');
    cy.contains('.wallet-details strong', 'Ví tiền mặt').should('be.visible');
    cy.contains('.wallet-details strong', 'Tên Nháp').should('not.exist');
    cy.get('@updateWallet.all').should('have.length', 0);
  });

  // TC_U2.3_08
  it('TC_U2.3_08_editDialog_clickBackdrop_shouldCloseWithoutCallingApi', () => {
    cy.intercept('PUT', '**/api/v1/wallets/*').as('updateWallet');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-backdrop').click('topLeft');

    cy.get('#wallet-edit-title').should('not.exist');
    cy.get('@updateWallet.all').should('have.length', 0);
  });

  // TC_U2.3_09
  it('TC_U2.3_09_editDialog_clickInsideDialog_shouldRemainOpen', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-action-dialog').click();

    cy.get('#wallet-edit-title').should('be.visible');
  });

  // TC_U2.3_10
  it('TC_U2.3_10_editDialog_cancelAndReopenSameWallet_shouldResetToOriginalValues', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Tên Bị Hủy');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="button"]').contains('Hủy').click();

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví tiền mặt');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'CASH');
  });

  // TC_U2.3_11
  it('TC_U2.3_11_editDialog_cancelWalletAThenOpenWalletB_shouldShowWalletBData', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Nháp Ví A');
    cy.get('.wallet-edit-form button[type="button"]').contains('Hủy').click();

    cy.get('button[aria-label="Chỉnh sửa Ví MoMo"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví MoMo');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'MOMO');
  });

  // =========================================================
  // NHÓM 3: CẬP NHẬT THÀNH CÔNG & CÁC BIẾN THỂ LOẠI VÍ
  // =========================================================

  // TC_U2.3_12
  it('TC_U2.3_12_updateWallet_changeNameOnly_shouldUpdateAndRefreshList', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Tiền mặt hằng ngày' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body).to.deep.equal({ walletName: 'Tiền mặt hằng ngày', walletType: 'CASH' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('updateWallet1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Tiền mặt hằng ngày');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateWallet1');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
    cy.get('.wallet-success').should('be.visible').and('contain.text', 'Cập nhật thông tin ví thành công.');
    cy.contains('.wallet-details strong', 'Tiền mặt hằng ngày').should('be.visible');
  });

  // TC_U2.3_13
  it('TC_U2.3_13_updateWallet_changeTypeFromCashToBankAccount_shouldDisplayNewType', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletType: 'BANK_ACCOUNT' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body.walletType).to.equal('BANK_ACCOUNT');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('updateType');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('BANK_ACCOUNT');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateType');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Tài khoản ngân hàng');
  });

  // TC_U2.3_14
  it('TC_U2.3_14_updateWallet_changeTypeFromBankAccountToMomo_shouldDisplayNewType', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 2 ? { ...w, walletType: 'MOMO' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/2', (req) => {
      expect(req.body.walletType).to.equal('MOMO');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[1] } });
    }).as('updateType');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Vietcombank"]').click();
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateType');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví Vietcombank').should('contain.text', 'MoMo');
  });

  // TC_U2.3_15
  it('TC_U2.3_15_updateWallet_changeTypeFromMomoToCash_shouldDisplayNewType', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 3 ? { ...w, walletType: 'CASH' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/3', (req) => {
      expect(req.body.walletType).to.equal('CASH');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[2] } });
    }).as('updateType');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví MoMo"]').click();
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('CASH');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateType');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví MoMo').should('contain.text', 'Tiền mặt');
  });

  // TC_U2.3_16
  it('TC_U2.3_16_updateWallet_changeBothNameAndType_shouldUpdateBothFields', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Quỹ MoMo Cá Nhân', walletType: 'MOMO' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body).to.deep.equal({ walletName: 'Quỹ MoMo Cá Nhân', walletType: 'MOMO' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('updateBoth');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Quỹ MoMo Cá Nhân');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateBoth');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Quỹ MoMo Cá Nhân').should('contain.text', 'MoMo');
  });

  // TC_U2.3_17
  it('TC_U2.3_17_updateWallet_afterSuccess_shouldPreserveWalletBalanceAndTotalBalance', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví mới đổi tên' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('updateWallet');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví mới đổi tên');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateWallet');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví mới đổi tên').should('contain.text', '500.000');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');
  });

  // TC_U2.3_18
  it('TC_U2.3_18_updateWallet_afterSuccess_shouldPreserveTotalWalletCount', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 2 ? { ...w, walletName: 'VCB Chính' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[1] },
    }).as('updateWallet');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Vietcombank"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('VCB Chính');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateWallet');
    cy.wait('@reloadWallets');
    cy.get('.wallet-count').should('contain.text', '4');
    cy.get('.balance-wallet-count').should('contain.text', '4 ví');
  });

  // TC_U2.3_19
  it('TC_U2.3_19_updateWallet_withLeadingAndTrailingSpaces_shouldTrimName', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví Chi Tiêu Mới' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body.walletName).to.equal('Ví Chi Tiêu Mới');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('updateTrim');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('   Ví Chi Tiêu Mới   ');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateTrim');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-details strong', 'Ví Chi Tiêu Mới').should('be.visible');
  });

  // TC_U2.3_20
  it('TC_U2.3_20_updateWallet_byPressingEnterKey_shouldSubmitAndCloseDialog', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví Nhấn Enter' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('updateEnter');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Nhấn Enter{enter}');

    cy.wait('@updateEnter');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
    cy.contains('.wallet-details strong', 'Ví Nhấn Enter').should('be.visible');
  });

  // TC_U2.3_21
  it('TC_U2.3_21_updateWallet_forInactiveWallet_shouldUpdateAndKeepInactiveStatus', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 4 ? { ...w, walletName: 'Ví cũ đã sửa', walletType: 'BANK_ACCOUNT' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/4', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[3] },
    }).as('updateInactive');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tạm ngưng"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví cũ đã sửa');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('BANK_ACCOUNT');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateInactive');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví cũ đã sửa')
      .should('contain.text', 'Tài khoản ngân hàng')
      .and('contain.text', 'Đã tạm ngưng');
  });

  // =========================================================
  // NHÓM 4: KIỂM TRA DỮ LIỆU NHẬP & GIÁ TRỊ BIÊN (VALIDATION)
  // =========================================================

  // TC_U2.3_22
  it('TC_U2.3_22_updateWallet_withEmptyName_shouldShowRequiredErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/wallets/*').as('updateWallet');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear();
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.contains('.wallet-edit-field small', 'Tên ví không được để trống và tối đa 100 ký tự.').should('be.visible');
    cy.get('#wallet-edit-title').should('be.visible');
    cy.get('@updateWallet.all').should('have.length', 0);
  });

  // TC_U2.3_23
  it('TC_U2.3_23_updateWallet_withWhitespaceOnlyName_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/wallets/*').as('updateWallet');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('       ');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.contains('.wallet-edit-field small', 'Tên ví không được để trống và tối đa 100 ký tự.').should('be.visible');
    cy.get('@updateWallet.all').should('have.length', 0);
  });

  // TC_U2.3_24
  it('TC_U2.3_24_updateWallet_withName1CharLowerBoundary_shouldSucceed', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'A' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body.walletName).to.equal('A');
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('update1Char');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('A');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@update1Char');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-details strong', /^A$/).should('be.visible');
  });

  // TC_U2.3_25
  it('TC_U2.3_25_updateWallet_withName100CharsUpperBoundary_shouldSucceed', () => {
    const name100 = 'V'.repeat(100);
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: name100 } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body.walletName).to.have.length(100);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('update100Chars');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type(name100);
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@update100Chars');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
  });

  // TC_U2.3_26
  it('TC_U2.3_26_updateWallet_inputShouldEnforceMaxlength100', () => {
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]')
      .clear()
      .type('A'.repeat(105))
      .invoke('val')
      .should('have.length', 100);
  });

  // TC_U2.3_27
  it('TC_U2.3_27_updateWallet_withVietnameseAndCommonSymbols_shouldSaveCorrectly', () => {
    const specialName = 'Ví MB Bank 2026 - Tiết kiệm #1';
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 2 ? { ...w, walletName: specialName } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/2', (req) => {
      expect(req.body.walletName).to.equal(specialName);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[1] } });
    }).as('updateSpecialName');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví Vietcombank"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type(specialName);
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateSpecialName');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-details strong', specialName).should('be.visible');
  });

  // TC_U2.3_28
  it('TC_U2.3_28_updateWallet_fixEmptyNameErrorDynamically_shouldClearErrorAndSave', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví Đã Sửa Lỗi' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('updateFixed');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear();
    cy.get('.wallet-edit-form button[type="submit"]').click();
    cy.contains('.wallet-edit-field small', 'Tên ví không được để trống và tối đa 100 ký tự.').should('be.visible');

    cy.get('.wallet-edit-form input[formControlName="walletName"]').type('Ví Đã Sửa Lỗi');
    cy.get('.wallet-edit-field small').should('not.exist');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateFixed');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
  });

  // =========================================================
  // NHÓM 5: QUY TẮC TRÙNG LẶP & TRẢI NGHIỆM UI
  // =========================================================

  // TC_U2.3_29
  it('TC_U2.3_29_updateWallet_duplicateNameAndType_shouldShowConflictMessageInDialog', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 409,
      body: {
        code: 409,
        message: 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn',
      },
    }).as('updateConflict');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví MoMo');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateConflict');
    cy.get('.wallet-dialog-error')
      .should('be.visible')
      .and('contain.text', 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn');
    cy.get('#wallet-edit-title').should('be.visible');
  });

  // TC_U2.3_30
  it('TC_U2.3_30_updateWallet_sameNameWithDifferentType_shouldBeAllowed', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví MoMo', walletType: 'CASH' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body).to.deep.equal({ walletName: 'Ví MoMo', walletType: 'CASH' });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('updateDiffType');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví MoMo');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateDiffType');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
  });

  // TC_U2.3_31
  it('TC_U2.3_31_updateWallet_keepSameNameAndSameType_shouldSaveWithoutSelfConflict', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets[0] },
    }).as('updateSame');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateSame');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
  });

  // TC_U2.3_32
  it('TC_U2.3_32_updateWallet_whileSaving_shouldShowSavingLabelAndDisableButtons', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      delay: 400,
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets[0] },
    }).as('updateSlow');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Đang Lưu');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.get('.wallet-edit-form button[type="submit"]')
      .should('be.disabled')
      .and('contain.text', 'Đang lưu...');
    cy.get('.wallet-edit-form button[type="button"]').should('be.disabled');

    cy.wait('@updateSlow');
    cy.wait('@reloadWallets');
  });

  // TC_U2.3_33
  it('TC_U2.3_33_updateWallet_afterConflictError_cancelAndReopen_shouldClearOldError', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 409,
      body: { code: 409, message: 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn' },
    }).as('updateConflict');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví MoMo');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();
    cy.wait('@updateConflict');
    cy.get('.wallet-dialog-error').should('be.visible');

    cy.get('.wallet-edit-form button[type="button"]').contains('Hủy').click();
    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();

    cy.get('.wallet-dialog-error').should('not.exist');
  });

  // TC_U2.3_34
  it('TC_U2.3_34_updateWallet_afterSuccess_shouldSyncNewNameInTransferWalletDropdown', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví Đồng Bộ Chuyển Tiền' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('updateSync');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Đồng Bộ Chuyển Tiền');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateSync');
    cy.wait('@reloadWallets');
    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').should(
      'contain.text',
      'Ví Đồng Bộ Chuyển Tiền',
    );
  });

  // TC_U2.3_35
  it('TC_U2.3_35_updateWallet_pressEnterWhenNameEmpty_shouldShowErrorAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/wallets/*').as('updateWallet');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('{enter}');

    cy.contains('.wallet-edit-field small', 'Tên ví không được để trống và tối đa 100 ký tự.').should(
      'be.visible',
    );
    cy.get('#wallet-edit-title').should('be.visible');
    cy.get('@updateWallet.all').should('have.length', 0);
  });

  // TC_U2.3_36
  it('TC_U2.3_36_updateWallet_trimmedNameMatchingAnotherWallet_shouldTrimAndShowConflict', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', (req) => {
      expect(req.body.walletName).to.equal('Ví MoMo');
      expect(req.body.walletType).to.equal('MOMO');
      req.reply({
        statusCode: 409,
        body: {
          code: 409,
          message: 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn',
        },
      });
    }).as('updateTrimConflict');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('   Ví MoMo   ');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateTrimConflict');
    cy.get('.wallet-dialog-error')
      .should('be.visible')
      .and('contain.text', 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn');
  });

  // TC_U2.3_37
  it('TC_U2.3_37_updateWallet_clickBackdropWhileSaving_shouldNotCloseDialog', () => {
    cy.intercept('PUT', '**/api/v1/wallets/1', {
      delay: 500,
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets[0] },
    }).as('updateSlow');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Không Đóng');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.get('.wallet-dialog-backdrop').click('topLeft', { force: true });
    cy.get('#wallet-edit-title').should('be.visible');

    cy.wait('@updateSlow');
    cy.wait('@reloadWallets');
    cy.get('#wallet-edit-title').should('not.exist');
  });

  // TC_U2.3_38
  it('TC_U2.3_38_updateWallet_afterSuccess_reopenSameWallet_shouldShowUpdatedValues', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, walletName: 'Ví Đã Cập Nhật', walletType: 'MOMO' } : w,
    );

    cy.intercept('PUT', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('updateWallet');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Chỉnh sửa Ví tiền mặt"]').click();
    cy.get('.wallet-edit-form input[formControlName="walletName"]').clear().type('Ví Đã Cập Nhật');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('MOMO');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateWallet');
    cy.wait('@reloadWallets');

    cy.get('.wallet-success').should('be.visible');

    cy.get('button[aria-label="Chỉnh sửa Ví Đã Cập Nhật"]').click();
    cy.get('.wallet-success').should('not.exist');
    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví Đã Cập Nhật');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').should('have.value', 'MOMO');
  });

  // TC_U2.3_39
  it('TC_U2.3_39_updateWallet_sameNameChangeTypeToMatchExistingWallet_shouldShowConflictError', () => {
    const walletsSameNameDiffType = [
      { walletId: 10, walletName: 'Ví chi tiêu', balance: 500000, walletType: 'CASH', isActive: true },
      { walletId: 11, walletName: 'Ví chi tiêu', balance: 300000, walletType: 'MOMO', isActive: true },
    ];

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: walletsSameNameDiffType },
    }).as('getSameNameWallets');

    cy.intercept('PUT', '**/api/v1/wallets/11', (req) => {
      expect(req.body).to.deep.equal({ walletName: 'Ví chi tiêu', walletType: 'CASH' });
      req.reply({
        statusCode: 409,
        body: {
          code: 409,
          message: 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn',
        },
      });
    }).as('updateTypeConflict');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getSameNameWallets');

    cy.get('.wallet-item')
      .contains('MoMo')
      .closest('.wallet-item')
      .find('button[aria-label="Chỉnh sửa Ví chi tiêu"]')
      .click();

    cy.get('.wallet-edit-form input[formControlName="walletName"]').should('have.value', 'Ví chi tiêu');
    cy.get('.wallet-edit-form select[formControlName="walletType"]').select('CASH');
    cy.get('.wallet-edit-form button[type="submit"]').click();

    cy.wait('@updateTypeConflict');
    cy.get('.wallet-dialog-error')
      .should('be.visible')
      .and('contain.text', 'Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn');
    cy.get('#wallet-edit-title').should('be.visible');
  });
});
