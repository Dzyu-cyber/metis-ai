import { useEffect, useState } from "react";

import type { FormEvent } from "react";

import {
    MapPin,
    UserRound,
    LockKeyhole,
    Plus,
    Pencil,
    Trash2,
    Star,
    CheckCircle2,
} from "lucide-react";

import axios from "axios";

import { useAuth } from "../context/AuthContext";

import {
    getProfile,
    updateProfile,
    changePassword,
} from "../api/profileApi";

import {
    getAddresses,
    createAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
} from "../api/addressApi";

import type { Address, AddressRequest } from "../types/Address";

import "./MyAccountPage.css";

const emptyAddress: AddressRequest = {
    fullName: "",
    phoneNumber: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    country: "India",
    defaultAddress: false,
};

function getErrorMessage(error: unknown, fallback: string): string {
    if (axios.isAxiosError(error)) {
        return (
            error.response?.data?.message ||
            fallback
        );
    }

    return fallback;
}

function MyAccountPage() {
    const { user, updateUser } = useAuth();

    const [fullName, setFullName] = useState(user?.fullName || "");
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileMessage, setProfileMessage] = useState("");
    const [profileError, setProfileError] = useState("");

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");

    const [addresses, setAddresses] = useState<Address[]>([]);
    const [addressLoading, setAddressLoading] = useState(true);
    const [addressError, setAddressError] = useState("");
    const [addressMessage, setAddressMessage] = useState("");

    const [addressForm, setAddressForm] =
        useState<AddressRequest>(emptyAddress);

    const [editingAddressId, setEditingAddressId] =
        useState<number | null>(null);

    const [showAddressForm, setShowAddressForm] = useState(false);
    const [savingAddress, setSavingAddress] = useState(false);

    useEffect(() => {
        let active = true;

        const loadData = async () => {
            try {
                const [profile, savedAddresses] = await Promise.all([
                    getProfile(),
                    getAddresses(),
                ]);

                if (!active) return;

                setFullName(profile.fullName);
                updateUser(profile);
                setAddresses(savedAddresses);
            } catch (error) {
                console.error("Failed to load account:", error);

                if (active) {
                    setAddressError(
                        "Unable to load your account information. Please refresh the page."
                    );
                }
            } finally {
                if (active) {
                    setAddressLoading(false);
                }
            }
        };

        loadData();

        return () => {
            active = false;
        };
    }, []);

    const handleProfileSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setProfileError("");
        setProfileMessage("");
        setProfileLoading(true);

        try {
            const updatedUser = await updateProfile({
                fullName: fullName.trim(),
            });

            updateUser(updatedUser);

            setProfileMessage("Your profile has been updated.");
        } catch (error) {
            setProfileError(
                getErrorMessage(error, "Unable to update your profile.")
            );
        } finally {
            setProfileLoading(false);
        }
    };

    const handlePasswordSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setPasswordError("");
        setPasswordMessage("");

        if (newPassword !== confirmPassword) {
            setPasswordError("New passwords do not match.");
            return;
        }

        if (newPassword.length < 8) {
            setPasswordError("Your new password must contain at least 8 characters.");
            return;
        }

        setPasswordLoading(true);

        try {
            await changePassword({
                currentPassword,
                newPassword,
            });

            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            setPasswordMessage("Your password has been changed.");
        } catch (error) {
            setPasswordError(
                getErrorMessage(error, "Unable to change your password.")
            );
        } finally {
            setPasswordLoading(false);
        }
    };

    const openNewAddressForm = () => {
        setEditingAddressId(null);
        setAddressForm({
            ...emptyAddress,
            fullName: user?.fullName || "",
        });
        setShowAddressForm(true);
        setAddressMessage("");
        setAddressError("");
    };

    const openEditAddressForm = (address: Address) => {
        setEditingAddressId(address.id);

        setAddressForm({
            fullName: address.fullName,
            phoneNumber: address.phoneNumber,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2 || "",
            city: address.city,
            state: address.state,
            postalCode: address.postalCode,
            country: address.country,
            defaultAddress: address.defaultAddress,
        });

        setShowAddressForm(true);
        setAddressMessage("");
        setAddressError("");
    };

    const handleAddressChange = (
        event: React.ChangeEvent<HTMLInputElement>
    ) => {
        const { name, value, checked, type } = event.target;

        setAddressForm((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleAddressSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setSavingAddress(true);
        setAddressError("");
        setAddressMessage("");

        try {
            const request: AddressRequest = {
                ...addressForm,
                fullName: addressForm.fullName.trim(),
                phoneNumber: addressForm.phoneNumber.trim(),
                addressLine1: addressForm.addressLine1.trim(),
                addressLine2: addressForm.addressLine2.trim(),
                city: addressForm.city.trim(),
                state: addressForm.state.trim(),
                postalCode: addressForm.postalCode.trim(),
                country: addressForm.country.trim(),
            };

            if (editingAddressId !== null) {
                await updateAddress(editingAddressId, request);
                setAddressMessage("Address updated successfully.");
            } else {
                await createAddress(request);
                setAddressMessage("Address added successfully.");
            }

            const updatedAddresses = await getAddresses();

            setAddresses(updatedAddresses);
            setShowAddressForm(false);
            setEditingAddressId(null);
        } catch (error) {
            setAddressError(
                getErrorMessage(error, "Unable to save this address.")
            );
        } finally {
            setSavingAddress(false);
        }
    };

    const handleDeleteAddress = async (id: number) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this address?"
        );

        if (!confirmed) return;

        setAddressError("");
        setAddressMessage("");

        try {
            await deleteAddress(id);

            setAddresses(await getAddresses());
            setAddressMessage("Address deleted successfully.");
        } catch (error) {
            setAddressError(
                getErrorMessage(error, "Unable to delete this address.")
            );
        }
    };

    const handleSetDefault = async (id: number) => {
        setAddressError("");
        setAddressMessage("");

        try {
            await setDefaultAddress(id);

            setAddresses(await getAddresses());
            setAddressMessage("Default address updated.");
        } catch (error) {
            setAddressError(
                getErrorMessage(error, "Unable to update the default address.")
            );
        }
    };

    return (
        <main className="account-page container">
            <div className="account-heading">
                <span className="eyebrow">YOUR ACCOUNT</span>
                <h1>My Account</h1>
                <p>Manage your personal information and delivery addresses.</p>
            </div>

            <div className="account-layout">
                <section className="account-section">
                    <div className="account-section-heading">
                        <div className="account-section-icon">
                            <UserRound size={20} />
                        </div>

                        <div>
                            <h2>Personal information</h2>
                            <p>Update your account details.</p>
                        </div>
                    </div>

                    <form
                        className="account-form"
                        onSubmit={handleProfileSubmit}
                    >
                        <div className="account-field">
                            <label htmlFor="accountFullName">Full name</label>
                            <input
                                id="accountFullName"
                                value={fullName}
                                onChange={(event) =>
                                    setFullName(event.target.value)
                                }
                                maxLength={100}
                                required
                            />
                        </div>

                        <div className="account-field">
                            <label htmlFor="accountEmail">Email address</label>
                            <input
                                id="accountEmail"
                                value={user?.email || ""}
                                disabled
                            />
                            <small>
                                Email changes are currently disabled.
                            </small>
                        </div>

                        <button
                            type="submit"
                            className="primary-button"
                            disabled={profileLoading}
                        >
                            {profileLoading ? "Saving..." : "Save changes"}
                        </button>

                        {profileMessage && (
                            <p className="account-success">
                                <CheckCircle2 size={16} />
                                {profileMessage}
                            </p>
                        )}

                        {profileError && (
                            <p className="account-error">{profileError}</p>
                        )}
                    </form>
                </section>

                <section className="account-section">
                    <div className="account-section-heading">
                        <div className="account-section-icon">
                            <LockKeyhole size={20} />
                        </div>

                        <div>
                            <h2>Change password</h2>
                            <p>Keep your account secure.</p>
                        </div>
                    </div>

                    <form
                        className="account-form"
                        onSubmit={handlePasswordSubmit}
                    >
                        <div className="account-field">
                            <label htmlFor="currentPassword">
                                Current password
                            </label>
                            <input
                                id="currentPassword"
                                type="password"
                                value={currentPassword}
                                onChange={(event) =>
                                    setCurrentPassword(event.target.value)
                                }
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        <div className="account-field">
                            <label htmlFor="newPassword">New password</label>
                            <input
                                id="newPassword"
                                type="password"
                                value={newPassword}
                                onChange={(event) =>
                                    setNewPassword(event.target.value)
                                }
                                minLength={8}
                                maxLength={72}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        <div className="account-field">
                            <label htmlFor="confirmPassword">
                                Confirm new password
                            </label>
                            <input
                                id="confirmPassword"
                                type="password"
                                value={confirmPassword}
                                onChange={(event) =>
                                    setConfirmPassword(event.target.value)
                                }
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="secondary-button"
                            disabled={passwordLoading}
                        >
                            {passwordLoading ? "Updating..." : "Change password"}
                        </button>

                        {passwordMessage && (
                            <p className="account-success">
                                <CheckCircle2 size={16} />
                                {passwordMessage}
                            </p>
                        )}

                        {passwordError && (
                            <p className="account-error">{passwordError}</p>
                        )}
                    </form>
                </section>

                <section className="account-section account-address-section">
                    <div className="account-section-heading address-heading">
                        <div className="account-section-icon">
                            <MapPin size={20} />
                        </div>

                        <div>
                            <h2>Saved addresses</h2>
                            <p>Manage your delivery destinations.</p>
                        </div>

                        <button
                            type="button"
                            className="secondary-button add-address-button"
                            onClick={openNewAddressForm}
                        >
                            <Plus size={17} />
                            Add address
                        </button>
                    </div>

                    {addressMessage && (
                        <p className="account-success">
                            <CheckCircle2 size={16} />
                            {addressMessage}
                        </p>
                    )}

                    {addressError && (
                        <p className="account-error">{addressError}</p>
                    )}

                    {addressLoading ? (
                        <p className="account-muted">Loading addresses...</p>
                    ) : addresses.length === 0 ? (
                        <div className="address-empty">
                            <MapPin size={30} />
                            <h3>No saved addresses</h3>
                            <p>
                                Add a delivery address to make checkout faster.
                            </p>
                            <button
                                type="button"
                                className="primary-button"
                                onClick={openNewAddressForm}
                            >
                                Add your first address
                            </button>
                        </div>
                    ) : (
                        <div className="address-grid">
                            {addresses.map((address) => (
                                <article
                                    className={`address-card ${
                                        address.defaultAddress ? "default" : ""
                                    }`}
                                    key={address.id}
                                >
                                    <div className="address-card-top">
                                        <div>
                                            <h3>{address.fullName}</h3>
                                            {address.defaultAddress && (
                                                <span className="default-address-label">
                                                    <Star size={12} fill="currentColor" />
                                                    Default address
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <p>{address.phoneNumber}</p>
                                    <p>{address.addressLine1}</p>

                                    {address.addressLine2 && (
                                        <p>{address.addressLine2}</p>
                                    )}

                                    <p>
                                        {address.city}, {address.state}{" "}
                                        {address.postalCode}
                                    </p>
                                    <p>{address.country}</p>

                                    <div className="address-card-actions">
                                        {!address.defaultAddress && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleSetDefault(address.id)
                                                }
                                            >
                                                <Star size={14} />
                                                Set default
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() =>
                                                openEditAddressForm(address)
                                            }
                                        >
                                            <Pencil size={14} />
                                            Edit
                                        </button>

                                        <button
                                            type="button"
                                            className="delete-address-action"
                                            onClick={() =>
                                                handleDeleteAddress(address.id)
                                            }
                                        >
                                            <Trash2 size={14} />
                                            Delete
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}

                    {showAddressForm && (
                        <div className="address-form-panel">
                            <div className="address-form-heading">
                                <div>
                                    <h3>
                                        {editingAddressId
                                            ? "Edit address"
                                            : "Add new address"}
                                    </h3>
                                    <p>
                                        Enter the details for your delivery
                                        address.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="address-close-button"
                                    onClick={() => setShowAddressForm(false)}
                                >
                                    ×
                                </button>
                            </div>

                            <form
                                className="account-form address-form"
                                onSubmit={handleAddressSubmit}
                            >
                                <div className="address-form-grid">
                                    <div className="account-field">
                                        <label>Full name *</label>
                                        <input
                                            name="fullName"
                                            value={addressForm.fullName}
                                            onChange={handleAddressChange}
                                            maxLength={100}
                                            required
                                        />
                                    </div>

                                    <div className="account-field">
                                        <label>Phone number *</label>
                                        <input
                                            name="phoneNumber"
                                            type="tel"
                                            value={addressForm.phoneNumber}
                                            onChange={handleAddressChange}
                                            maxLength={20}
                                            required
                                        />
                                    </div>

                                    <div className="account-field full-width">
                                        <label>Address line 1 *</label>
                                        <input
                                            name="addressLine1"
                                            value={addressForm.addressLine1}
                                            onChange={handleAddressChange}
                                            maxLength={255}
                                            required
                                        />
                                    </div>

                                    <div className="account-field full-width">
                                        <label>Address line 2</label>
                                        <input
                                            name="addressLine2"
                                            value={addressForm.addressLine2}
                                            onChange={handleAddressChange}
                                            maxLength={255}
                                        />
                                    </div>

                                    <div className="account-field">
                                        <label>City *</label>
                                        <input
                                            name="city"
                                            value={addressForm.city}
                                            onChange={handleAddressChange}
                                            maxLength={100}
                                            required
                                        />
                                    </div>

                                    <div className="account-field">
                                        <label>State *</label>
                                        <input
                                            name="state"
                                            value={addressForm.state}
                                            onChange={handleAddressChange}
                                            maxLength={100}
                                            required
                                        />
                                    </div>

                                    <div className="account-field">
                                        <label>Postal code *</label>
                                        <input
                                            name="postalCode"
                                            value={addressForm.postalCode}
                                            onChange={handleAddressChange}
                                            maxLength={20}
                                            required
                                        />
                                    </div>

                                    <div className="account-field">
                                        <label>Country *</label>
                                        <input
                                            name="country"
                                            value={addressForm.country}
                                            onChange={handleAddressChange}
                                            maxLength={100}
                                            required
                                        />
                                    </div>
                                </div>

                                <label className="default-address-checkbox">
                                    <input
                                        type="checkbox"
                                        name="defaultAddress"
                                        checked={addressForm.defaultAddress}
                                        onChange={handleAddressChange}
                                    />
                                    Set as my default address
                                </label>

                                <div className="address-form-actions">
                                    <button
                                        type="button"
                                        className="secondary-button"
                                        onClick={() =>
                                            setShowAddressForm(false)
                                        }
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        className="primary-button"
                                        disabled={savingAddress}
                                    >
                                        {savingAddress
                                            ? "Saving..."
                                            : editingAddressId
                                              ? "Save address"
                                              : "Add address"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}

export default MyAccountPage;