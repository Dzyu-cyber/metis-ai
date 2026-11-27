package com.metis.backend.dto;

public class ImageUploadResponse {

    private String secureUrl;
    private String publicId;

    public ImageUploadResponse(String secureUrl, String publicId) {
        this.secureUrl = secureUrl;
        this.publicId = publicId;
    }

    public String getSecureUrl() {
        return secureUrl;
    }

    public String getPublicId() {
        return publicId;
    }
}
