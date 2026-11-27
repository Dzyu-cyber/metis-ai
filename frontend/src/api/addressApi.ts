import api from "./axios";

import type { Address, AddressRequest } from "../types/Address";

export const getAddresses = async (): Promise<Address[]> => {
    const response = await api.get<Address[]>("/addresses");
    return response.data;
};

export const createAddress = async (
    data: AddressRequest
): Promise<Address> => {
    const response = await api.post<Address>("/addresses", data);
    return response.data;
};

export const updateAddress = async (
    id: number,
    data: AddressRequest
): Promise<Address> => {
    const response = await api.put<Address>(`/addresses/${id}`, data);
    return response.data;
};

export const deleteAddress = async (id: number): Promise<void> => {
    await api.delete(`/addresses/${id}`);
};

export const setDefaultAddress = async (
    id: number
): Promise<Address> => {
    const response = await api.patch<Address>(`/addresses/${id}/default`);
    return response.data;
};