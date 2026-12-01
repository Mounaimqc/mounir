/**
 * Wahbi Zoghbi - Database Service
 * Firebase Firestore + Cloudinary Integration
 * @version 1.0.0
 */

import {
    collection, addDoc, getDocs, getDoc, doc, updateDoc, deleteDoc,
    query, orderBy, where, serverTimestamp, setDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "./firebase-config.js";

// ============================================
// ☁️ CLOUDINARY IMAGE UPLOAD
// ============================================

/**
 * Upload image to Cloudinary using unsigned preset
 * @param {File} file - The image file to upload
 * @param {string} folder - Optional folder name in Cloudinary
 * @returns {Promise<string>} - Secure URL of the uploaded image
 */
export async function uploadImage(file, folder = 'wahbi-zoghbi') {
    if (!file) return null;
    
    // ✅ Validate file type and size
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    if (!validTypes.includes(file.type)) {
        throw new Error('Format non supporté. Utilisez JPG, PNG ou WebP.');
    }
    if (file.size > maxSize) {
        throw new Error('Image trop lourde. Maximum 5Mo.');
    }

    // ⚙️ Cloudinary Configuration (Same as Phone Haven)
    const CLOUD_NAME = "dy7bererc";
    const UPLOAD_PRESET = "BladiShop";

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);
    if (folder) formData.append("folder", folder);

    try {
        console.log(`☁️ Cloudinary: Upload de ${file.name}...`);
        
        const response = await fetch(
            `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
            { method: "POST", body: formData }
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `Erreur HTTP ${response.status}`);
        }

        const data = await response.json();
        console.log("✅ Cloudinary: Upload réussi:", data.secure_url);
        return data.secure_url;
        
    } catch (err) {
        console.error("❌ Cloudinary Error:", err.message);
        throw new Error(`Échec de l'upload: ${err.message}`);
    }
}

// ============================================
// 📦 PRODUCTS SERVICE
// ============================================

/**
 * Add new product to Firestore
 * @param {Object} product - Product data object
 * @returns {Promise<string>} - Document ID
 */
export async function addProduct(product) {
    try {
        const newProduct = {
            ...product,
            dateAdded: serverTimestamp(),
            quantity: product.quantity || 0,
            flavors: product.flavors || [],
            views: 0,
            sold: 0
        };
        const docRef = await addDoc(collection(db, "produits"), newProduct);
        console.log("✅ Product added:", docRef.id);
        return docRef.id;
    } catch (error) {
        console.error("❌ Error adding product:", error);
        throw error;
    }
}

/**
 * Get all products from Firestore
 * @returns {Promise<Array>} - Array of products
 */
export async function getProducts() {
    try {
        const q = query(collection(db, "produits"), orderBy("dateAdded", "desc"));
        const snapshot = await getDocs(q);
        return snapshot.docs
            .filter(d => d.id !== CATEGORIES_DOC_ID && d.id !== BRANDS_DOC_ID && !d.data().isSystemConfig)
            .map(d => ({ id: d.id, ...d.data() }));
    } catch (error) {
        console.error("❌ Error fetching products:", error);
        throw error;
    }
}

/**
 * Update existing product
 * @param {string} id - Product document ID
 * @param {Object} data - Fields to update
 */
export async function updateProduct(id, data) {
    try {
        await updateDoc(doc(db, "produits", id), {
            ...data,
            updatedAt: serverTimestamp()
        });
        console.log("✅ Product updated:", id);
    } catch (error) {
        console.error("❌ Error updating product:", error);
        throw error;
    }
}

/**
 * Delete product from Firestore
 * @param {string} id - Product document ID
 */
export async function deleteProduct(id) {
    try {
        await deleteDoc(doc(db, "produits", id));
        console.log("✅ Product deleted:", id);
    } catch (error) {
        console.error("❌ Error deleting product:", error);
        throw error;
    }
}

/**
 * Get product by ID
 * @param {string} id - Product document ID
 * @returns {Promise<Object|null>}
 */
export async function getProductById(id) {
    try {
        const docRef = doc(db, "produits", id);
        const snapshot = await getDoc(docRef);
        if (snapshot.exists()) {
            return { id: snapshot.id, ...snapshot.data() };
        }
        return null;
    } catch (error) {
        console.error("❌ Error fetching product:", error);
        throw error;
    }
}

// ============================================
// 📁 CATEGORIES SERVICE
// ============================================

export const CATEGORIES_DOC_ID = "__categories_config__";

export const DEFAULT_CATEGORIES = [
    { id: "cat_default_0", name: "Protéines whey", image: "https://goldenbody.dz/web/image/product.public.category/54/image_1920", description: "Protéines de qualité supérieure" },
    { id: "cat_default_1", name: "Masse / Gainer", image: "https://goldenbody.dz/web/image/product.public.category/42/image_1920", description: "Prenez du muscle rapidement" },
    { id: "cat_default_2", name: "Acide aminé", image: "https://goldenbody.dz/web/image/product.public.category/38/image_1920", description: "Récupération et acides aminés essentiels" },
    { id: "cat_default_3", name: "Force / Energie", image: "https://goldenbody.dz/web/image/product.public.category/54/image_1920", description: "Boostez vos performances et votre énergie" },
    { id: "cat_default_4", name: "Brûleur de graisse", image: "https://www.nutrition87.com/images/pages/bruleur-2.jpg", description: "Atteignez vos objectifs minceur et définition" },
    { id: "cat_default_5", name: "Autre", image: "", description: "Autres produits et accessoires" }
];

function sortCategories(list) {
    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

async function saveCategoriesList(items) {
    const configRef = doc(db, "produits", CATEGORIES_DOC_ID);
    await setDoc(configRef, {
        isSystemConfig: true,
        items: items,
        updatedAt: serverTimestamp()
    });
}

/**
 * Get all categories from Firestore (stored in produits/__categories_config__)
 * @returns {Promise<Array>} - Array of categories
 */
export async function getCategories() {
    try {
        const configRef = doc(db, "produits", CATEGORIES_DOC_ID);
        const snap = await getDoc(configRef);

        if (!snap.exists() || !Array.isArray(snap.data().items)) {
            console.log("ℹ️ Initialisation des catégories par défaut dans Firestore...");
            const seeded = DEFAULT_CATEGORIES.map((c, idx) => ({
                id: c.id || `cat_default_${idx}`,
                name: c.name,
                image: c.image || "",
                description: c.description || ""
            }));
            try {
                await saveCategoriesList(seeded);
            } catch (seedErr) {
                console.warn("⚠️ Impossible d'enregistrer les catégories par défaut:", seedErr);
            }
            return sortCategories(seeded);
        }

        const items = snap.data().items.map((c, idx) => ({
            id: c.id || `cat_${idx}`,
            name: c.name || "",
            image: c.image || "",
            description: c.description || ""
        }));

        return sortCategories(items);
    } catch (error) {
        console.error("❌ Erreur getCategories:", error);
        return sortCategories(DEFAULT_CATEGORIES);
    }
}

/**
 * Add a new category
 * @param {Object} category - { name, image, description }
 * @returns {Promise<string>} - Category ID
 */
export async function addCategory(category) {
    if (!category.name || !category.name.trim()) {
        throw new Error("Le nom de la catégorie est requis");
    }

    const trimmedName = category.name.trim();
    const existingCategories = await getCategories();
    const duplicate = existingCategories.find(c => (c.name || '').toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) {
        throw new Error(`La catégorie "${trimmedName}" existe déjà.`);
    }

    try {
        const newId = `cat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newCategory = {
            id: newId,
            name: trimmedName,
            image: category.image ? category.image.trim() : "",
            description: category.description ? category.description.trim() : "",
            createdAt: new Date().toISOString()
        };

        const updatedList = [...existingCategories, newCategory];
        await saveCategoriesList(updatedList);

        console.log("✅ Catégorie ajoutée:", newId);
        return newId;
    } catch (error) {
        console.error("❌ Erreur addCategory:", error);
        throw error;
    }
}

/**
 * Update an existing category
 * @param {string} id - Category ID
 * @param {Object} data - { name, image, description }
 * @param {string} oldName - Previous category name to update affected products
 */
export async function updateCategory(id, data, oldName = null) {
    if (!data.name || !data.name.trim()) {
        throw new Error("Le nom de la catégorie est requis");
    }

    const trimmedName = data.name.trim();

    try {
        const existingCategories = await getCategories();
        const duplicate = existingCategories.find(c => c.id !== id && (c.name || '').toLowerCase() === trimmedName.toLowerCase());
        if (duplicate) {
            throw new Error(`La catégorie "${trimmedName}" existe déjà.`);
        }

        const updatedList = existingCategories.map(c => {
            if (c.id !== id) return c;
            return {
                ...c,
                name: trimmedName,
                image: data.image !== undefined ? (data.image ? data.image.trim() : "") : (c.image || ""),
                description: data.description !== undefined ? (data.description ? data.description.trim() : "") : (c.description || ""),
                updatedAt: new Date().toISOString()
            };
        });

        await saveCategoriesList(updatedList);
        console.log("✅ Catégorie mise à jour:", id);

        // If category name was renamed, update all products referencing old name
        if (oldName && oldName !== trimmedName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("category", "==", oldName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs
                    .filter(d => d.id !== CATEGORIES_DOC_ID && !d.data().isSystemConfig)
                    .map(d => updateDoc(doc(db, "produits", d.id), { category: trimmedName }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) mis à jour vers la catégorie "${trimmedName}"`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de mettre à jour les produits liés:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur updateCategory:", error);
        throw error;
    }
}

/**
 * Delete a category
 * @param {string} id - Category ID
 * @param {string} categoryName - Category name to migrate affected products
 */
export async function deleteCategory(id, categoryName = null) {
    try {
        const existingCategories = await getCategories();
        const updatedList = existingCategories.filter(c => c.id !== id);
        await saveCategoriesList(updatedList);
        console.log("✅ Catégorie supprimée:", id);

        // Migrate products with this category to 'Autre'
        if (categoryName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("category", "==", categoryName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs
                    .filter(d => d.id !== CATEGORIES_DOC_ID && d.id !== BRANDS_DOC_ID && !d.data().isSystemConfig)
                    .map(d => updateDoc(doc(db, "produits", d.id), { category: "Autre" }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) reclassé(s) dans 'Autre'`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de reclasser les produits:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur deleteCategory:", error);
        throw error;
    }
}

// ============================================
// 🏷️ BRANDS (MARQUES) SERVICE
// ============================================

export const BRANDS_DOC_ID = "__brands_config__";

export const DEFAULT_BRANDS = [
    { id: "brand_default_0", name: "Optimum Nutrition", image: "", description: "Leader mondial de la nutrition sportive" },
    { id: "brand_default_1", name: "MuscleTech", image: "", description: "Suppléments haute performance" },
    { id: "brand_default_2", name: "Dymatize", image: "", description: "Protéines et acides aminés avancés" },
    { id: "brand_default_3", name: "BSN", image: "", description: "Nutrition et performance athlétique" },
    { id: "brand_default_4", name: "Applied Nutrition", image: "", description: "Qualité certifiée et formules innovantes" },
    { id: "brand_default_5", name: "Scitec Nutrition", image: "", description: "Nutrition sportive européenne" },
    { id: "brand_default_6", name: "Nutrex", image: "", description: "Brûleurs et boosters puissants" },
    { id: "brand_default_7", name: "Autre", image: "", description: "Autres marques" }
];

function sortBrands(list) {
    return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

async function saveBrandsList(items) {
    const configRef = doc(db, "produits", BRANDS_DOC_ID);
    await setDoc(configRef, {
        isSystemConfig: true,
        items: items,
        updatedAt: serverTimestamp()
    });
}

/**
 * Get all brands from Firestore (stored in produits/__brands_config__)
 * @returns {Promise<Array>} - Array of brands
 */
export async function getBrands() {
    try {
        const configRef = doc(db, "produits", BRANDS_DOC_ID);
        const snap = await getDoc(configRef);

        if (!snap.exists() || !Array.isArray(snap.data().items)) {
            console.log("ℹ️ Initialisation des marques par défaut dans Firestore...");
            const seeded = DEFAULT_BRANDS.map((b, idx) => ({
                id: b.id || `brand_default_${idx}`,
                name: b.name,
                image: b.image || "",
                description: b.description || ""
            }));
            try {
                await saveBrandsList(seeded);
            } catch (seedErr) {
                console.warn("⚠️ Impossible d'enregistrer les marques par défaut:", seedErr);
            }
            return sortBrands(seeded);
        }

        const items = snap.data().items.map((b, idx) => ({
            id: b.id || `brand_${idx}`,
            name: b.name || "",
            image: b.image || "",
            description: b.description || ""
        }));

        return sortBrands(items);
    } catch (error) {
        console.error("❌ Erreur getBrands:", error);
        return sortBrands(DEFAULT_BRANDS);
    }
}

/**
 * Add a new brand
 * @param {Object} brand - { name, image, description }
 * @returns {Promise<string>} - Brand ID
 */
export async function addBrand(brand) {
    if (!brand.name || !brand.name.trim()) {
        throw new Error("Le nom de la marque est requis");
    }

    const trimmedName = brand.name.trim();
    const existingBrands = await getBrands();
    const duplicate = existingBrands.find(b => (b.name || '').toLowerCase() === trimmedName.toLowerCase());
    if (duplicate) {
        throw new Error(`La marque "${trimmedName}" existe déjà.`);
    }

    try {
        const newId = `brand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newBrand = {
            id: newId,
            name: trimmedName,
            image: brand.image ? brand.image.trim() : "",
            description: brand.description ? brand.description.trim() : "",
            createdAt: new Date().toISOString()
        };

        const updatedList = [...existingBrands, newBrand];
        await saveBrandsList(updatedList);

        console.log("✅ Marque ajoutée:", newId);
        return newId;
    } catch (error) {
        console.error("❌ Erreur addBrand:", error);
        throw error;
    }
}

/**
 * Update an existing brand
 * @param {string} id - Brand ID
 * @param {Object} data - { name, image, description }
 * @param {string} oldName - Previous brand name to update affected products
 */
export async function updateBrand(id, data, oldName = null) {
    if (!data.name || !data.name.trim()) {
        throw new Error("Le nom de la marque est requis");
    }

    const trimmedName = data.name.trim();

    try {
        const existingBrands = await getBrands();
        const duplicate = existingBrands.find(b => b.id !== id && (b.name || '').toLowerCase() === trimmedName.toLowerCase());
        if (duplicate) {
            throw new Error(`La marque "${trimmedName}" existe déjà.`);
        }

        const updatedList = existingBrands.map(b => {
            if (b.id !== id) return b;
            return {
                ...b,
                name: trimmedName,
                image: data.image !== undefined ? (data.image ? data.image.trim() : "") : (b.image || ""),
                description: data.description !== undefined ? (data.description ? data.description.trim() : "") : (b.description || ""),
                updatedAt: new Date().toISOString()
            };
        });

        await saveBrandsList(updatedList);
        console.log("✅ Marque mise à jour:", id);

        if (oldName && oldName !== trimmedName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("brand", "==", oldName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs
                    .filter(d => d.id !== CATEGORIES_DOC_ID && d.id !== BRANDS_DOC_ID && !d.data().isSystemConfig)
                    .map(d => updateDoc(doc(db, "produits", d.id), { brand: trimmedName }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) mis à jour vers la marque "${trimmedName}"`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de mettre à jour les produits liés:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur updateBrand:", error);
        throw error;
    }
}

/**
 * Delete a brand
 * @param {string} id - Brand ID
 * @param {string} brandName - Brand name to migrate affected products
 */
export async function deleteBrand(id, brandName = null) {
    try {
        const existingBrands = await getBrands();
        const updatedList = existingBrands.filter(b => b.id !== id);
        await saveBrandsList(updatedList);
        console.log("✅ Marque supprimée:", id);

        if (brandName) {
            try {
                const prodQuery = query(collection(db, "produits"), where("brand", "==", brandName));
                const prodSnap = await getDocs(prodQuery);
                const updates = prodSnap.docs
                    .filter(d => d.id !== CATEGORIES_DOC_ID && d.id !== BRANDS_DOC_ID && !d.data().isSystemConfig)
                    .map(d => updateDoc(doc(db, "produits", d.id), { brand: "Autre" }));
                await Promise.all(updates);
                console.log(`✅ ${updates.length} produit(s) reclassé(s) dans 'Autre'`);
            } catch (prodErr) {
                console.warn("⚠️ Impossible de reclasser les produits:", prodErr);
            }
        }
    } catch (error) {
        console.error("❌ Erreur deleteBrand:", error);
        throw error;
    }
}

// ============================================
// 📤 EXPORTS
// ============================================

export default {
    uploadImage,
    addProduct,
    getProducts,
    updateProduct,
    deleteProduct,
    getProductById,
    getCategories,
    addCategory,
    updateCategory,
    deleteCategory,
    DEFAULT_CATEGORIES,
    CATEGORIES_DOC_ID,
    getBrands,
    addBrand,
    updateBrand,
    deleteBrand,
    DEFAULT_BRANDS,
    BRANDS_DOC_ID,
    db
};
