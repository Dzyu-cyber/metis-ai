package com.metis.backend.repository;

import com.metis.backend.entity.CustomerOrder;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<CustomerOrder, Long> {

    Optional<CustomerOrder> findByOrderNumber(String orderNumber);

    Optional<CustomerOrder> findByOrderNumberAndUser_Id(
            String orderNumber,
            Long userId
    );

    List<CustomerOrder> findAllByUser_IdOrderByCreatedAtDesc(Long userId);

    List<CustomerOrder> findAllByOrderByCreatedAtDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM CustomerOrder o WHERE o.orderNumber = :orderNumber")
    Optional<CustomerOrder> findByOrderNumberForUpdate(
            @Param("orderNumber") String orderNumber
    );
}
