package com.metis.backend.repository;

import com.metis.backend.entity.PaymentAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentAttemptRepository
        extends JpaRepository<PaymentAttempt, Long> {

    List<PaymentAttempt> findAllByOrder_IdOrderByCreatedAtDesc(Long orderId);

    Optional<PaymentAttempt> findByIdempotencyKey(String idempotencyKey);

    Optional<PaymentAttempt> findByGatewayReference(String gatewayReference);

    Optional<PaymentAttempt> findByIdAndOrder_User_Id(
            Long id,
            Long userId
    );
}
