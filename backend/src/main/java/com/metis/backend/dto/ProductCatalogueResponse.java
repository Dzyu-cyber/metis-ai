package com.metis.backend.dto;

import java.util.List;

public record ProductCatalogueResponse(
        int totalProducts,
        List<ProductEntry> products
) {

    public record ProductEntry(
            ProductResponse product,
            List<SpecificationEntry> specifications
    ) {}

    public record SpecificationEntry(
            String specName,
            String specValue
    ) {}
}
