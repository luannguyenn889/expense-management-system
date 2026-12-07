describe('U1.4: E2E Automation Test - Chỉnh Sửa Thông Tin Người Dùng', () => {
  const initialUser = {
    userId: 1,
    fullName: 'Nguyễn Văn A',
    username: 'nguyenvana',
    email: 'vana@gmail.com',
    role: 'USER',
  };

  beforeEach(() => {
    cy.visit('/profile', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
        win.sessionStorage.setItem('expense-management-user-full-name', initialUser.fullName);
        win.sessionStorage.setItem('expense-management-username', initialUser.username);
        win.sessionStorage.setItem('expense-management-user-email', initialUser.email);
        win.sessionStorage.setItem('expense-management-user-role', initialUser.role);
      },
    });
  });

  // TC_U1.4_01
  it('TC_U1.4_01_profile_shouldDisplayCurrentUserInfo', () => {
    cy.get('input[formControlName="fullName"]').should('have.value', initialUser.fullName);
    cy.get('input[formControlName="email"]').should('have.value', initialUser.email);
  });

  // TC_U1.4_02
  it('TC_U1.4_02_updateProfile_withValidData_shouldUpdateSuccessfully', () => {
    cy.intercept('PUT', '**/api/v1/users/me', (req) => {
      expect(req.headers.authorization).to.equal('Bearer mock-jwt-token-12345');
      expect(req.body).to.deep.equal({
        fullName: 'Nguyễn Văn B',
        username: initialUser.username,
        email: 'vanb@gmail.com',
      });
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'Thành công',
          data: {
            userId: 1,
            fullName: 'Nguyễn Văn B',
            username: initialUser.username,
            email: 'vanb@gmail.com',
            role: 'USER',
          },
        },
      });
    }).as('updateProfileSuccess');

    cy.get('input[formControlName="fullName"]').clear().type('Nguyễn Văn B');
    cy.get('input[formControlName="email"]').clear().type('vanb@gmail.com');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileSuccess');
    cy.get('.profile-success')
      .should('be.visible')
      .and('contain.text', 'Cập nhật thông tin tài khoản thành công.');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-user-full-name')).to.equal('Nguyễn Văn B');
      expect(win.sessionStorage.getItem('expense-management-user-email')).to.equal('vanb@gmail.com');
    });
  });

  // TC_U1.4_03
  it('TC_U1.4_03_updateProfile_withSpacesAndUppercaseEmail_shouldTrimAndLowercase', () => {
    cy.intercept('PUT', '**/api/v1/users/me', (req) => {
      expect(req.body.fullName).to.equal('Trần Thị C');
      expect(req.body.email).to.equal('tranthic@gmail.com');
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'Thành công',
          data: {
            userId: 1,
            fullName: 'Trần Thị C',
            username: initialUser.username,
            email: 'tranthic@gmail.com',
            role: 'USER',
          },
        },
      });
    }).as('updateProfileTrim');

    cy.get('input[formControlName="fullName"]').clear().type('   Trần Thị C   ');
    cy.get('input[formControlName="email"]').clear().type('   TranThiC@GMAIL.COM   ');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileTrim');
    cy.get('input[formControlName="fullName"]').should('have.value', 'Trần Thị C');
    cy.get('input[formControlName="email"]').should('have.value', 'tranthic@gmail.com');
  });

  // TC_U1.4_04
  it('TC_U1.4_04_updateProfile_persistsAfterReload', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Thành công',
        data: {
          userId: 1,
          fullName: 'Lê Minh D',
          username: initialUser.username,
          email: 'leminhd@gmail.com',
          role: 'USER',
        },
      },
    }).as('updateProfileReload');

    cy.get('input[formControlName="fullName"]').clear().type('Lê Minh D');
    cy.get('input[formControlName="email"]').clear().type('leminhd@gmail.com');
    cy.get('button.profile-save').click();
    cy.wait('@updateProfileReload');

    cy.reload();

    cy.get('input[formControlName="fullName"]').should('have.value', 'Lê Minh D');
    cy.get('input[formControlName="email"]').should('have.value', 'leminhd@gmail.com');
  });

  // TC_U1.4_05
  it('TC_U1.4_05_updateProfile_clickCancel_shouldResetToSavedValues', () => {
    cy.get('input[formControlName="fullName"]').clear().type('Tên Tạm Thời');
    cy.get('input[formControlName="email"]').clear().type('tamthoi@gmail.com');
    cy.get('button.profile-cancel').click();

    cy.get('input[formControlName="fullName"]').should('have.value', initialUser.fullName);
    cy.get('input[formControlName="email"]').should('have.value', initialUser.email);
  });

  // TC_U1.4_06
  it('TC_U1.4_06_updateProfile_withEmptyFullName_shouldShowRequiredError', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    cy.get('input[formControlName="fullName"]').clear();
    cy.get('button.profile-save').click();

    cy.contains('Vui lòng nhập họ và tên.').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_07
  it('TC_U1.4_07_updateProfile_withWhitespaceFullName_shouldShowBlankError', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    cy.get('input[formControlName="fullName"]').clear().type('     ');
    cy.get('button.profile-save').click();

    cy.contains('Họ và tên không được để trống.').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_08
  it('TC_U1.4_08_updateProfile_withFullNameExceeding100Chars_shouldShowMaxLengthError', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    cy.get('input[formControlName="fullName"]').clear().type('A'.repeat(101));
    cy.get('button.profile-save').click();

    cy.contains('Họ và tên không được vượt quá 100 ký tự.').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_09
  it('TC_U1.4_09_updateProfile_withEmptyEmail_shouldShowRequiredError', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    cy.get('input[formControlName="email"]').clear();
    cy.get('button.profile-save').click();

    cy.contains('Vui lòng nhập email.').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_10
  it('TC_U1.4_10_updateProfile_withInvalidEmailFormat_shouldShowFormatError', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    cy.get('input[formControlName="email"]').clear().type('email-khong-hop-le');
    cy.get('button.profile-save').click();

    cy.contains('Email không đúng định dạng.').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_11
  it('TC_U1.4_11_updateProfile_withEmailExceeding255Chars_shouldRejectAndNotCallApi', () => {
    cy.intercept('PUT', '**/api/v1/users/me').as('updateApi');

    const local = 'a'.repeat(50);
    const sub = 'b'.repeat(50);
    const longEmail = `${local}@${sub}.${sub}.${sub}.${sub}.com`; // 258 chars
    cy.get('input[formControlName="email"]').clear().type(longEmail);
    cy.get('button.profile-save').click();

    cy.get('#profile-email').should('have.attr', 'aria-invalid', 'true');
    cy.get('.profile-field-error').should('be.visible');
    cy.get('@updateApi.all').should('have.length', 0);
  });

  // TC_U1.4_12
  it('TC_U1.4_12_updateProfile_withDuplicateEmail_shouldShowConflictError', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 409,
      body: {
        code: 409,
        message: 'Email đã được sử dụng',
        data: null,
      },
    }).as('updateProfileConflict');

    cy.get('input[formControlName="email"]').clear().type('trungemail@gmail.com');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileConflict');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Email đã được sử dụng');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-user-email')).to.equal(initialUser.email);
    });
  });

  // TC_U1.4_13
  it('TC_U1.4_13_updateProfile_shouldUpdateSidebarDisplayNameImmediately', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'Thành công',
        data: {
          userId: 1,
          fullName: 'Phạm Thị E',
          username: initialUser.username,
          email: initialUser.email,
          role: 'USER',
        },
      },
    }).as('updateProfileSidebar');

    cy.get('.profile-summary strong').should('contain.text', initialUser.fullName);

    cy.get('input[formControlName="fullName"]').clear().type('Phạm Thị E');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileSidebar');
    cy.get('.profile-summary strong').should('contain.text', 'Phạm Thị E');
  });

  // TC_U1.4_14
  it('TC_U1.4_14_updateProfile_withFullNameExactly100Chars_shouldUpdateSuccessfully', () => {
    const name100 = 'A'.repeat(100);
    cy.intercept('PUT', '**/api/v1/users/me', (req) => {
      expect(req.body.fullName).to.equal(name100);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'Thành công',
          data: {
            userId: 1,
            fullName: name100,
            username: initialUser.username,
            email: initialUser.email,
            role: 'USER',
          },
        },
      });
    }).as('updateProfile100');

    cy.get('input[formControlName="fullName"]').clear().type(name100);
    cy.get('button.profile-save').click();

    cy.wait('@updateProfile100');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.4_15
  it('TC_U1.4_15_updateProfile_whenBackendRejectsSpecialCharsInName_shouldShowServerError', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Họ và tên chỉ được chứa chữ cái và khoảng trắng, không chứa số hoặc ký tự đặc biệt',
        data: null,
      },
    }).as('updateProfileBadRequest');

    cy.get('input[formControlName="fullName"]').clear().type('Nguyễn Văn A 123');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileBadRequest');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Họ và tên chỉ được chứa chữ cái và khoảng trắng');
  });

  // TC_U1.4_16
  it('TC_U1.4_16_updateProfile_whenTokenExpired401_shouldLogoutAndRedirectToLogin', () => {
    cy.intercept('PUT', '**/api/v1/users/me', {
      statusCode: 401,
      body: { code: 401, message: 'Unauthorized', data: null },
    }).as('updateProfileUnauthorized');

    cy.get('input[formControlName="fullName"]').clear().type('Nguyễn Văn F');
    cy.get('button.profile-save').click();

    cy.wait('@updateProfileUnauthorized');
    cy.url().should('include', '/login');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-token')).to.be.null;
    });
  });

  // TC_U1.4_17
  it('TC_U1.4_17_profile_whenUnauthenticated_shouldRedirectToLogin', () => {
    cy.visit('/profile', {
      onBeforeLoad(win) {
        win.sessionStorage.clear();
      },
    });

    cy.url().should('include', '/login');
  });
});
