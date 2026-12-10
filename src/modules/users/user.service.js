import { AppError } from '../../utils/AppError.js';
import * as userRepository from '../../repositories/user.repository.js';

const notFound = (message, code) => new AppError(message, 404, code);

export const getProfile = async (userId) => {
    const user = await userRepository.findUserProfile(userId);
    if (!user) {
        throw notFound('User not found.', 'USER_NOT_FOUND');
    }
    return user;
};

export const updateProfile = async (userId, data) => userRepository.updateUserProfile(userId, data);

export const deactivateAccount = (userId) => userRepository.deactivateUser(userId);

export const listAddresses = (userId) => userRepository.listUserAddresses(userId);

export const createAddress = async (userId, data) => {
    const commune = await userRepository.findCommune(data.communeId);
    if (!commune) {
        throw notFound('Commune not found.', 'COMMUNE_NOT_FOUND');
    }
    return userRepository.createUserAddress(userId, data);
};

export const updateAddress = async (userId, addressId, data) => {
    if (data.communeId !== undefined) {
        const commune = await userRepository.findCommune(data.communeId);
        if (!commune) {
            throw notFound('Commune not found.', 'COMMUNE_NOT_FOUND');
        }
    }

    const address = await userRepository.updateUserAddress(userId, addressId, data);
    if (!address) {
        throw notFound('Address not found.', 'ADDRESS_NOT_FOUND');
    }
    return address;
};

export const deleteAddress = async (userId, addressId) => {
    try {
        const deleted = await userRepository.deleteUserAddress(userId, addressId);
        if (!deleted) {
            throw notFound('Address not found.', 'ADDRESS_NOT_FOUND');
        }
    } catch (error) {
        if (error?.code === 'P2003') {
            throw new AppError('This address is used by an existing order and cannot be deleted.', 409, 'ADDRESS_IN_USE');
        }
        throw error;
    }
};

export const getNotificationPreferences = (userId) => (
    userRepository.getNotificationPreferences(userId)
);

export const updateNotificationPreferences = (userId, data) => (
    userRepository.updateNotificationPreferences(userId, data)
);

export const listWilayas = () => userRepository.listWilayas();

export const listCommunes = async (wilayaId) => {
    const wilaya = await userRepository.findWilaya(wilayaId);
    if (!wilaya) {
        throw notFound('Wilaya not found.', 'WILAYA_NOT_FOUND');
    }
    return userRepository.listCommunes(wilayaId);
};
