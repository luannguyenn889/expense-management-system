package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.TransactionCreateRequest;
import com.expensemanagement.backend.DTO.request.TransactionFilterRequest;
import com.expensemanagement.backend.DTO.request.TransactionUpdateRequest;
import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.TransactionPageResponse;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Transaction;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class TransactionService {

    public static final BigDecimal MAX_BALANCE = new BigDecimal("9999999999999.99");
    public static final String TYPE_INCOME = "INCOME";
    public static final String TYPE_EXPENSE = "EXPENSE";
    public static final String TYPE_TRANSFER = "TRANSFER";
    public static final String DEFAULT_DEPOSIT_CATEGORY_NAME = "Nạp tiền";

    private final TransactionRepository transactionRepository;
    private final WalletRepository walletRepository;
    private final CategoryRepository categoryRepository;

    public TransactionService(
            TransactionRepository transactionRepository,
            WalletRepository walletRepository,
            CategoryRepository categoryRepository
    ) {
        this.transactionRepository = transactionRepository;
        this.walletRepository = walletRepository;
        this.categoryRepository = categoryRepository;
    }

    /**
     * [CNTT46-85] Tạo mới giao dịch Thu nhập hoặc Chi tiêu theo ví và danh mục.
     */
    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse createTransaction(Long userId, TransactionCreateRequest request) {
        requireAuthenticatedUser(userId);

        if (request == null || request.getWalletId() == null) {
            throw new IllegalArgumentException("Ví giao dịch không được để trống");
        }
        if (request.getCategoryId() == null) {
            throw new IllegalArgumentException("Danh mục không được để trống");
        }
        if (request.getTransactionType() == null || request.getTransactionType().isBlank()) {
            throw new IllegalArgumentException("Loại giao dịch không được để trống");
        }

        String normalizedType = request.getTransactionType().trim().toUpperCase(Locale.ROOT);
        if (!TYPE_INCOME.equals(normalizedType) && !TYPE_EXPENSE.equals(normalizedType)) {
            throw new IllegalArgumentException("Loại giao dịch chỉ chấp nhận INCOME hoặc EXPENSE");
        }

        BigDecimal amount = validatePositiveAmount(request.getAmount(), "Số tiền giao dịch phải lớn hơn 0");
        Wallet wallet = getOwnedActiveWallet(userId, request.getWalletId(), "Ví giao dịch");
        Category category = getValidCategoryForTransaction(userId, request.getCategoryId(), normalizedType);

        if (TYPE_EXPENSE.equals(normalizedType)) {
            if (wallet.getBalance().compareTo(amount) < 0) {
                throw new IllegalArgumentException("Số dư ví không đủ để thực hiện giao dịch chi tiêu");
            }
            wallet.setBalance(wallet.getBalance().subtract(amount));
        } else {
            BigDecimal newBalance = wallet.getBalance().add(amount);
            validateMaxBalance(newBalance, "Ví giao dịch");
            wallet.setBalance(newBalance);
        }

        Wallet savedWallet = walletRepository.save(wallet);

        LocalDateTime transactionDate = request.getTransactionDate() != null
                ? request.getTransactionDate()
                : LocalDateTime.now();

        Transaction transaction = Transaction.builder()
                .walletId(savedWallet.getWalletId())
                .destinationWalletId(null)
                .categoryId(category.getCategoryId())
                .transactionType(normalizedType)
                .amount(amount)
                .transactionDate(transactionDate)
                .note(normalizeNote(request.getNote(), null))
                .build();

        Transaction savedTransaction = transactionRepository.save(transaction);
        return mapToTransactionResponse(savedTransaction, savedWallet.getWalletName(), null, category.getCategoryName());
    }

    /**
     * [CNTT46-57] Thực hiện chuyển tiền nội bộ giữa hai ví đang hoạt động của cùng người dùng.
     */
    @Transactional(rollbackFor = Exception.class)
    public WalletTransferResponse transferBetweenWallets(Long userId, WalletTransferRequest request) {
        requireAuthenticatedUser(userId);

        if (request == null || request.getSourceWalletId() == null || request.getDestinationWalletId() == null) {
            throw new IllegalArgumentException("Ví nguồn và ví đích không được để trống");
        }
        if (request.getSourceWalletId().equals(request.getDestinationWalletId())) {
            throw new IllegalArgumentException("Không thể chuyển tiền sang cùng một ví");
        }

        BigDecimal amount = validatePositiveAmount(request.getAmount(), "Số tiền chuyển phải lớn hơn 0");

        Wallet sourceWallet = getOwnedActiveWallet(userId, request.getSourceWalletId(), "Ví nguồn");
        Wallet destinationWallet = getOwnedActiveWallet(userId, request.getDestinationWalletId(), "Ví đích");

        if (sourceWallet.getBalance().compareTo(amount) < 0) {
            throw new IllegalArgumentException("Số dư ví nguồn không đủ để thực hiện giao dịch");
        }

        BigDecimal newDestinationBalance = destinationWallet.getBalance().add(amount);
        if (newDestinationBalance.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số dư ví đích sau khi nhận không được vượt quá 9.999.999.999.999 đ");
        }

        sourceWallet.setBalance(sourceWallet.getBalance().subtract(amount));
        destinationWallet.setBalance(newDestinationBalance);

        Wallet savedSource = walletRepository.save(sourceWallet);
        Wallet savedDestination = walletRepository.save(destinationWallet);

        LocalDateTime transactionDate = request.getTransactionDate() != null
                ? request.getTransactionDate()
                : LocalDateTime.now();

        Transaction transaction = Transaction.builder()
                .walletId(savedSource.getWalletId())
                .destinationWalletId(savedDestination.getWalletId())
                .categoryId(null)
                .transactionType(TYPE_TRANSFER)
                .amount(amount)
                .transactionDate(transactionDate)
                .note(normalizeNote(request.getNote(), "Chuyển tiền giữa các ví"))
                .build();

        Transaction savedTransaction = transactionRepository.save(transaction);

        TransactionResponse txResponse = mapToTransactionResponse(
                savedTransaction,
                savedSource.getWalletName(),
                savedDestination.getWalletName(),
                null
        );

        return WalletTransferResponse.builder()
                .transaction(txResponse)
                .sourceWalletId(savedSource.getWalletId())
                .sourceWalletName(savedSource.getWalletName())
                .sourceWalletBalance(savedSource.getBalance())
                .destinationWalletId(savedDestination.getWalletId())
                .destinationWalletName(savedDestination.getWalletName())
                .destinationWalletBalance(savedDestination.getBalance())
                .build();
    }

    /**
     * [CNTT46-58] Nạp thêm tiền vào ví đang hoạt động của người dùng hiện tại.
     */
    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse depositToWallet(Long userId, WalletDepositRequest request) {
        requireAuthenticatedUser(userId);

        if (request == null || request.getWalletId() == null) {
            throw new IllegalArgumentException("Ví nhận tiền không được để trống");
        }

        BigDecimal amount = validatePositiveAmount(request.getAmount(), "Số tiền nạp phải lớn hơn 0");
        Wallet wallet = getOwnedActiveWallet(userId, request.getWalletId(), "Ví nhận tiền");

        Category category = resolveDepositCategory(userId, request.getCategoryId());

        BigDecimal newBalance = wallet.getBalance().add(amount);
        if (newBalance.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số dư ví sau khi nạp không được vượt quá 9.999.999.999.999 đ");
        }

        wallet.setBalance(newBalance);
        Wallet savedWallet = walletRepository.save(wallet);

        LocalDateTime transactionDate = request.getTransactionDate() != null
                ? request.getTransactionDate()
                : LocalDateTime.now();

        Transaction transaction = Transaction.builder()
                .walletId(savedWallet.getWalletId())
                .destinationWalletId(null)
                .categoryId(category.getCategoryId())
                .transactionType(TYPE_INCOME)
                .amount(amount)
                .transactionDate(transactionDate)
                .note(normalizeNote(request.getNote(), "Nạp tiền vào ví"))
                .build();

        Transaction savedTransaction = transactionRepository.save(transaction);
        return mapToTransactionResponse(savedTransaction, savedWallet.getWalletName(), null, category.getCategoryName());
    }

    /**
     * [CNTT46-59] Chỉnh sửa thông tin giao dịch và đồng bộ lại số dư ví liên quan.
     */
    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse updateTransaction(Long userId, Long transactionId, TransactionUpdateRequest request) {
        requireAuthenticatedUser(userId);

        if (transactionId == null || request == null) {
            throw new IllegalArgumentException("Thông tin cập nhật giao dịch không hợp lệ");
        }

        BigDecimal newAmount = validatePositiveAmount(request.getAmount(), "Số tiền giao dịch phải lớn hơn 0");

        Transaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException("Giao dịch không tồn tại"));

        Wallet sourceWallet = getOwnedActiveWallet(userId, transaction.getWalletId(), "Ví giao dịch");
        BigDecimal oldAmount = transaction.getAmount();
        String txType = transaction.getTransactionType();

        String destinationWalletName = null;
        String categoryName = null;

        if (TYPE_TRANSFER.equalsIgnoreCase(txType)) {
            if (transaction.getDestinationWalletId() == null) {
                throw new IllegalArgumentException("Giao dịch chuyển tiền thiếu thông tin ví đích");
            }
            Wallet destinationWallet = getOwnedActiveWallet(userId, transaction.getDestinationWalletId(), "Ví đích");

            BigDecimal newSourceBalance = sourceWallet.getBalance().add(oldAmount).subtract(newAmount);
            if (newSourceBalance.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Số dư ví nguồn không đủ cho số tiền mới");
            }
            validateMaxBalance(newSourceBalance, "Ví nguồn");

            BigDecimal newDestBalance = destinationWallet.getBalance().subtract(oldAmount).add(newAmount);
            if (newDestBalance.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Số dư ví đích không đủ để hoàn tác số tiền cũ");
            }
            validateMaxBalance(newDestBalance, "Ví đích");

            sourceWallet.setBalance(newSourceBalance);
            destinationWallet.setBalance(newDestBalance);
            walletRepository.save(sourceWallet);
            walletRepository.save(destinationWallet);
            destinationWalletName = destinationWallet.getWalletName();
        } else if (TYPE_INCOME.equalsIgnoreCase(txType)) {
            BigDecimal newBalance = sourceWallet.getBalance().subtract(oldAmount).add(newAmount);
            if (newBalance.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Số dư ví không đủ để giảm số tiền thu nhập này");
            }
            validateMaxBalance(newBalance, "Ví giao dịch");
            sourceWallet.setBalance(newBalance);
            walletRepository.save(sourceWallet);
            categoryName = resolveUpdatedCategoryName(userId, transaction, request.getCategoryId(), TYPE_INCOME);
        } else if (TYPE_EXPENSE.equalsIgnoreCase(txType)) {
            BigDecimal newBalance = sourceWallet.getBalance().add(oldAmount).subtract(newAmount);
            if (newBalance.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Số dư ví không đủ cho số tiền chi tiêu mới");
            }
            validateMaxBalance(newBalance, "Ví giao dịch");
            sourceWallet.setBalance(newBalance);
            walletRepository.save(sourceWallet);
            categoryName = resolveUpdatedCategoryName(userId, transaction, request.getCategoryId(), TYPE_EXPENSE);
        } else {
            throw new IllegalArgumentException("Loại giao dịch không hợp lệ: " + txType);
        }

        transaction.setAmount(newAmount);
        if (request.getTransactionDate() != null) {
            transaction.setTransactionDate(request.getTransactionDate());
        }
        if (request.getNote() != null) {
            transaction.setNote(normalizeNote(request.getNote(), null));
        }

        Transaction savedTransaction = transactionRepository.save(transaction);
        return mapToTransactionResponse(
                savedTransaction,
                sourceWallet.getWalletName(),
                destinationWalletName,
                categoryName
        );
    }

    private void validateMaxBalance(BigDecimal balance, String walletLabel) {
        if (balance.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException(walletLabel + " không được vượt quá 9.999.999.999.999 đ");
        }
    }

    private String resolveUpdatedCategoryName(
            Long userId,
            Transaction transaction,
            Long requestedCategoryId,
            String expectedType
    ) {
        if (requestedCategoryId != null) {
            Category category = getValidCategoryForTransaction(userId, requestedCategoryId, expectedType);
            transaction.setCategoryId(category.getCategoryId());
            return category.getCategoryName();
        }
        if (transaction.getCategoryId() != null) {
            return categoryRepository.findById(transaction.getCategoryId())
                    .map(Category::getCategoryName)
                    .orElse(null);
        }
        return null;
    }

    /**
     * [CNTT46-60] Xem lịch sử và lọc giao dịch theo ví, danh mục, loại, khoảng thời gian, từ khóa.
     */
    @Transactional(readOnly = true)
    public TransactionPageResponse getTransactionHistory(Long userId, TransactionFilterRequest filter) {
        requireAuthenticatedUser(userId);

        TransactionFilterRequest effectiveFilter = filter != null ? filter : TransactionFilterRequest.builder().build();
        validateFilterRequest(effectiveFilter);

        List<Wallet> userWallets = walletRepository.findByUserId(userId);
        Map<Long, Wallet> walletMap = userWallets.stream()
                .collect(Collectors.toMap(Wallet::getWalletId, Function.identity()));

        if (effectiveFilter.getWalletId() != null && !walletMap.containsKey(effectiveFilter.getWalletId())) {
            Wallet requestedWallet = walletRepository.findById(effectiveFilter.getWalletId())
                    .orElseThrow(() -> new ResourceNotFoundException("Ví không tồn tại"));
            if (!userId.equals(requestedWallet.getUserId())) {
                throw new UnauthorizedException("Bạn không có quyền xem giao dịch của ví này");
            }
        }

        if (userWallets.isEmpty()) {
            return TransactionPageResponse.builder()
                    .items(List.of())
                    .page(effectiveFilter.getPage())
                    .size(effectiveFilter.getSize())
                    .totalElements(0L)
                    .totalPages(0)
                    .build();
        }

        List<Long> userWalletIds = new ArrayList<>(walletMap.keySet());
        Specification<Transaction> specification = TransactionSpecification.withFilters(userWalletIds, effectiveFilter);
        PageRequest pageable = PageRequest.of(
                effectiveFilter.getPage(),
                effectiveFilter.getSize(),
                Sort.by(Sort.Order.desc("transactionDate"), Sort.Order.desc("createdAt"))
        );

        Page<Transaction> pageResult = transactionRepository.findAll(specification, pageable);
        Set<Long> categoryIds = pageResult.getContent().stream()
                .map(Transaction::getCategoryId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, String> categoryNameMap = categoryIds.isEmpty()
                ? Collections.emptyMap()
                : categoryRepository.findAllById(categoryIds).stream()
                        .collect(Collectors.toMap(Category::getCategoryId, Category::getCategoryName));

        List<TransactionResponse> items = pageResult.getContent().stream()
                .map(tx -> {
                    Wallet source = walletMap.get(tx.getWalletId());
                    Wallet dest = tx.getDestinationWalletId() != null ? walletMap.get(tx.getDestinationWalletId()) : null;
                    String categoryName = tx.getCategoryId() != null ? categoryNameMap.get(tx.getCategoryId()) : null;
                    return mapToTransactionResponse(
                            tx,
                            source != null ? source.getWalletName() : null,
                            dest != null ? dest.getWalletName() : null,
                            categoryName
                    );
                })
                .toList();

        return TransactionPageResponse.builder()
                .items(items)
                .page(pageResult.getNumber())
                .size(pageResult.getSize())
                .totalElements(pageResult.getTotalElements())
                .totalPages(pageResult.getTotalPages())
                .build();
    }

    /**
     * [CNTT46-60] Lấy chi tiết một giao dịch thuộc quyền sở hữu của người dùng hiện tại.
     */
    @Transactional(readOnly = true)
    public TransactionResponse getTransactionById(Long userId, Long transactionId) {
        requireAuthenticatedUser(userId);
        if (transactionId == null) {
            throw new IllegalArgumentException("Mã giao dịch không được để trống");
        }

        Transaction transaction = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResourceNotFoundException("Giao dịch không tồn tại"));

        Wallet sourceWallet = walletRepository.findById(transaction.getWalletId())
                .orElseThrow(() -> new ResourceNotFoundException("Ví giao dịch không tồn tại"));
        if (!userId.equals(sourceWallet.getUserId())) {
            throw new UnauthorizedException("Bạn không có quyền xem giao dịch này");
        }

        String destWalletName = transaction.getDestinationWalletId() != null
                ? walletRepository.findById(transaction.getDestinationWalletId())
                        .map(Wallet::getWalletName)
                        .orElse(null)
                : null;
        String categoryName = transaction.getCategoryId() != null
                ? categoryRepository.findById(transaction.getCategoryId())
                        .map(Category::getCategoryName)
                        .orElse(null)
                : null;

        return mapToTransactionResponse(transaction, sourceWallet.getWalletName(), destWalletName, categoryName);
    }

    private void validateFilterRequest(TransactionFilterRequest filter) {
        if (filter.getPage() < 0) {
            throw new IllegalArgumentException("Số trang phải lớn hơn hoặc bằng 0");
        }
        if (filter.getSize() < 1 || filter.getSize() > 100) {
            throw new IllegalArgumentException("Kích thước trang phải nằm trong khoảng từ 1 đến 100");
        }
        if (filter.getFromDate() != null && filter.getToDate() != null
                && filter.getFromDate().isAfter(filter.getToDate())) {
            throw new IllegalArgumentException("Thời gian bắt đầu không được sau thời gian kết thúc");
        }
        if (filter.getTransactionType() != null && !filter.getTransactionType().isBlank()) {
            String normalized = filter.getTransactionType().trim().toUpperCase(Locale.ROOT);
            if (!TYPE_INCOME.equals(normalized) && !TYPE_EXPENSE.equals(normalized) && !TYPE_TRANSFER.equals(normalized)) {
                throw new IllegalArgumentException("Loại giao dịch không hợp lệ. Chỉ chấp nhận INCOME, EXPENSE hoặc TRANSFER");
            }
        }
    }

    protected Category resolveDepositCategory(Long userId, Long categoryId) {
        if (categoryId != null) {
            return getValidCategoryForTransaction(userId, categoryId, TYPE_INCOME);
        }

        return categoryRepository
                .findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue(
                        DEFAULT_DEPOSIT_CATEGORY_NAME,
                        TYPE_INCOME
                )
                .orElseGet(() -> categoryRepository.save(Category.builder()
                        .userId(null)
                        .categoryName(DEFAULT_DEPOSIT_CATEGORY_NAME)
                        .categoryType(TYPE_INCOME)
                        .isActive(true)
                        .build()));
    }

    protected Category getValidCategoryForTransaction(Long userId, Long categoryId, String expectedType) {
        Category category = categoryRepository.findByCategoryIdAndIsActiveTrue(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Danh mục không tồn tại hoặc đã ngừng sử dụng"));

        if (category.getUserId() != null && !userId.equals(category.getUserId())) {
            throw new UnauthorizedException("Bạn không có quyền sử dụng danh mục này");
        }

        if (!expectedType.equalsIgnoreCase(category.getCategoryType())) {
            throw new IllegalArgumentException("Loại danh mục không phù hợp với loại giao dịch " + expectedType);
        }

        return category;
    }

    protected void requireAuthenticatedUser(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }
    }

    protected BigDecimal validatePositiveAmount(BigDecimal amount, String message) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(message);
        }
        if (amount.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số tiền giao dịch không được vượt quá 9.999.999.999.999 đ");
        }
        return amount;
    }

    protected Wallet getOwnedActiveWallet(Long userId, Long walletId, String walletLabel) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new ResourceNotFoundException(walletLabel + " không tồn tại"));

        if (!userId.equals(wallet.getUserId())) {
            throw new UnauthorizedException("Bạn không có quyền thao tác trên " + walletLabel.toLowerCase());
        }

        if (!Boolean.TRUE.equals(wallet.getIsActive())) {
            throw new IllegalArgumentException(walletLabel + " đã ngừng hoạt động, không thể thực hiện giao dịch");
        }

        return wallet;
    }

    protected String normalizeNote(String rawNote, String defaultNote) {
        if (rawNote == null || rawNote.isBlank()) {
            return defaultNote;
        }
        String trimmed = rawNote.trim();
        if (trimmed.length() > 500) {
            throw new IllegalArgumentException("Ghi chú tối đa 500 ký tự");
        }
        return trimmed;
    }

    protected TransactionResponse mapToTransactionResponse(
            Transaction transaction,
            String walletName,
            String destinationWalletName,
            String categoryName
    ) {
        return TransactionResponse.builder()
                .transactionId(transaction.getTransactionId())
                .walletId(transaction.getWalletId())
                .walletName(walletName)
                .destinationWalletId(transaction.getDestinationWalletId())
                .destinationWalletName(destinationWalletName)
                .categoryId(transaction.getCategoryId())
                .categoryName(categoryName)
                .transactionType(transaction.getTransactionType())
                .amount(transaction.getAmount())
                .transactionDate(transaction.getTransactionDate())
                .note(transaction.getNote())
                .createdAt(transaction.getCreatedAt())
                .updatedAt(transaction.getUpdatedAt())
                .build();
    }
}
