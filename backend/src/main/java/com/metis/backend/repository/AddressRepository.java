package com.metis.backend.repository;

import com.metis.backend.entity.Address;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AddressRepository extends JpaRepository<Address, Long> {

    List<Address> findAllByUser_IdOrderByDefaultAddressDescCreatedAtDesc(Long userId);

    List<Address> findAllByUser_Id(Long userId);

    Optional<Address> findByIdAndUser_Id(Long id, Long userId);

    Optional<Address> findFirstByUser_IdOrderByCreatedAtDesc(Long userId);

    boolean existsByUser_Id(Long userId);
}