/**
 * Wahbi Zoghbi - Brands (Marques) Manager
 * Handles Add, Edit, Delete of Product Brands with Firestore & Cloudinary
 * Synchronizes brand selects across Admin Dashboard and Products Management
 */

import { collection, doc, onSnapshot }
    from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "./firebase-config.js";
import {
    getBrands,
    addBrand,
    updateBrand,
    deleteBrand,
    uploadImage,
    DEFAULT_BRANDS,
    BRANDS_DOC_ID,
    CATEGORIES_DOC_ID
} from "./db-service.js";

let allBrands = [];
let productBrandCounts = {};
let brandImageMode = 'url';

// ==========================================
// 🔔 NOTIFICATION HELPER
// ==========================================
function notify(message, type = 'success') {
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
    } else if (typeof window.showNotification === 'function') {
        window.showNotification(message, type);
    } else {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation'}"></i> <span>${message}</span>`;
        document.body.appendChild(toast);
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// ==========================================
// 🔄 REAL-TIME SYNCHRONIZATION
// ==========================================

export function initBrandsManager() {
    listenToBrands();
    listenToProductBrandCounts();
    setupBrandFormUI();
}

function listenToBrands() {
    try {
        const configRef = doc(db, "produits", BRANDS_DOC_ID);
        onSnapshot(configRef, async (docSnap) => {
            if (!docSnap.exists() || !Array.isArray(docSnap.data().items)) {
                allBrands = await getBrands();
            } else {
                const items = docSnap.data().items || [];
                allBrands = items
                    .map((b, idx) => ({
                        id: b.id || `brand_${idx}`,
                        name: b.name || "",
                        image: b.image || "",
                        description: b.description || ""
                    }))
                    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            }
            updateBrandsUI();
            syncBrandSelects();
        }, (error) => {
            console.error("❌ Erreur listener brands:", error);
            allBrands = [...DEFAULT_BRANDS].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            updateBrandsUI();
            syncBrandSelects();
        });
    } catch (err) {
        console.error("❌ Impossible d'initialiser onSnapshot brands:", err);
    }
}

function listenToProductBrandCounts() {
    try {
        const prodCol = collection(db, "produits");
        onSnapshot(prodCol, (snapshot) => {
            productBrandCounts = {};
            snapshot.forEach(docSnap => {
                const prod = docSnap.data();
                if (docSnap.id === CATEGORIES_DOC_ID || docSnap.id === BRANDS_DOC_ID || prod.isSystemConfig) return;
                const brand = prod.brand || '';
                if (brand) {
                    productBrandCounts[brand] = (productBrandCounts[brand] || 0) + 1;
                }
            });
            updateBrandsUI();
        }, (err) => {
            console.warn("⚠️ Listener product brand counts:", err);
        });
    } catch (err) {
        console.warn("⚠️ Error listening to product brands:", err);
    }
}

// ==========================================
// 🎨 UI RENDERING & MODAL
// ==========================================

export function openBrandsModal() {
    const modal = document.getElementById('brandsModal');
    if (!modal) return;

    toggleBrandForm(false);
    updateBrandsUI();
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

export function closeBrandsModal() {
    const modal = document.getElementById('brandsModal');
    if (!modal) return;

    modal.classList.remove('active');
    document.body.style.overflow = '';
    toggleBrandForm(false);
}

function updateBrandsUI() {
    const tbody = document.getElementById('brandsTableBody');
    const badge = document.getElementById('brandCountBadge');

    if (badge) {
        const count = allBrands.length;
        badge.textContent = `${count} marque${count > 1 ? 's' : ''}`;
    }

    if (!tbody) return;

    const searchTerm = document.getElementById('brandSearchInput')?.value.toLowerCase().trim() || '';
    const filtered = allBrands.filter(b =>
        (b.name || '').toLowerCase().includes(searchTerm) ||
        (b.description || '').toLowerCase().includes(searchTerm)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 30px; color: var(--text-light);">
                    ${searchTerm ? 'Aucune marque ne correspond à votre recherche.' : 'Aucune marque enregistrée.'}
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(brand => {
        const count = productBrandCounts[brand.name] || 0;
        const imgDisplay = brand.image ?
            `<img src="${escapeHtml(brand.image)}" alt="${escapeHtml(brand.name)}" style="width: 40px; height: 40px; object-fit: contain; border-radius: 6px; border: 1px solid var(--border); background: #fff; padding: 2px;" onerror="this.onerror=null; this.src='logo.jpeg';">` :
            `<div style="width: 40px; height: 40px; border-radius: 6px; background: rgba(245, 158, 11, 0.12); color: #f59e0b; display: flex; align-items: center; justify-content: center; font-size: 1rem;"><i class="fa-solid fa-award"></i></div>`;

        return `
            <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;">
                <td style="padding: 10px 14px; vertical-align: middle;">${imgDisplay}</td>
                <td style="padding: 10px 14px; vertical-align: middle;">
                    <div style="font-weight: 600; color: var(--text); font-size: 0.9rem;">${escapeHtml(brand.name)}</div>
                    ${brand.description ? `<div style="font-size: 0.75rem; color: var(--text-light); max-width: 320px; white-space: normal; line-height: 1.2; margin-top: 2px;">${escapeHtml(brand.description)}</div>` : ''}
                </td>
                <td style="padding: 10px 14px; vertical-align: middle;">
                    <span style="display: inline-block; font-size: 0.75rem; padding: 3px 8px; border-radius: 12px; background: ${count > 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255, 255, 255, 0.05)'}; color: ${count > 0 ? 'var(--success)' : 'var(--text-light)'}; font-weight: 600;">
                        ${count} produit${count > 1 ? 's' : ''}
                    </span>
                </td>
                <td style="padding: 10px 14px; vertical-align: middle; text-align: right; white-space: nowrap;">
                    <button type="button" class="icon-btn" onclick="window.editBrand('${brand.id}')" title="Modifier" style="display: inline-flex; margin-right: 4px;">
                        <i class="fa-solid fa-pen-to-square"></i>
                    </button>
                    <button type="button" class="icon-btn delete" onclick="window.deleteBrandAction('${brand.id}')" title="Supprimer" style="display: inline-flex;">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

export function filterBrandsList() {
    updateBrandsUI();
}

// ==========================================
// 📝 FORM CONTROLS (Add / Edit)
// ==========================================

export function toggleBrandForm(show = true, brandData = null) {
    const container = document.getElementById('brandFormContainer');
    const title = document.getElementById('brandFormTitle');
    const nameInput = document.getElementById('brandNameInput');
    const descInput = document.getElementById('brandDescInput');
    const urlInput = document.getElementById('brandImageUrlInput');
    const editIdInput = document.getElementById('brandEditId');
    const oldNameInput = document.getElementById('brandOldName');
    const previewContainer = document.getElementById('brandImagePreviewContainer');
    const previewImg = document.getElementById('brandPreviewImg');
    const submitBtn = document.getElementById('btnSaveBrandSubmit');

    if (!container) return;

    if (!show) {
        container.style.display = 'none';
        resetBrandForm();
        return;
    }

    container.style.display = 'block';

    if (brandData) {
        title.innerHTML = '<i class="fa-solid fa-pen-to-square" style="color: var(--warning);"></i> Modifier la marque';
        editIdInput.value = brandData.id || '';
        oldNameInput.value = brandData.name || '';
        nameInput.value = brandData.name || '';
        descInput.value = brandData.description || '';
        urlInput.value = brandData.image || '';

        setBrandImageMode('url');
        if (brandData.image && previewContainer && previewImg) {
            previewImg.src = brandData.image;
            previewContainer.style.display = 'block';
        } else if (previewContainer) {
            previewContainer.style.display = 'none';
        }

        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-check"></i> Mettre à jour';
    } else {
        title.innerHTML = '<i class="fa-solid fa-circle-plus" style="color: var(--primary);"></i> Ajouter une marque';
        resetBrandForm();
        if (submitBtn) submitBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Ajouter la marque';
    }

    nameInput.focus();
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function resetBrandForm() {
    const form = document.getElementById('brandForm');
    if (form) form.reset();

    const editId = document.getElementById('brandEditId');
    const oldName = document.getElementById('brandOldName');
    const finalImg = document.getElementById('brandImageFinal');
    if (editId) editId.value = '';
    if (oldName) oldName.value = '';
    if (finalImg) finalImg.value = '';

    const previewContainer = document.getElementById('brandImagePreviewContainer');
    if (previewContainer) previewContainer.style.display = 'none';
    const previewImg = document.getElementById('brandPreviewImg');
    if (previewImg) previewImg.src = '';

    setBrandImageMode('url');
}

export function setBrandImageMode(mode) {
    brandImageMode = mode;
    const btnUrl = document.getElementById('brandImageModeUrl');
    const btnUpload = document.getElementById('brandImageModeUpload');
    const urlContainer = document.getElementById('brandImageUrlContainer');
    const uploadContainer = document.getElementById('brandImageUploadContainer');

    if (!btnUrl || !btnUpload) return;

    if (mode === 'url') {
        btnUrl.className = 'btn btn-primary';
        btnUpload.className = 'btn btn-outline';
        if (urlContainer) urlContainer.style.display = 'block';
        if (uploadContainer) uploadContainer.style.display = 'none';
    } else {
        btnUpload.className = 'btn btn-primary';
        btnUrl.className = 'btn btn-outline';
        if (urlContainer) urlContainer.style.display = 'none';
        if (uploadContainer) uploadContainer.style.display = 'block';
    }
}

function setupBrandFormUI() {
    const fileInput = document.getElementById('brandImageFileInput');
    const previewContainer = document.getElementById('brandImagePreviewContainer');
    const previewImg = document.getElementById('brandPreviewImg');

    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    if (previewImg) previewImg.src = event.target.result;
                    if (previewContainer) previewContainer.style.display = 'block';
                };
                reader.readAsDataURL(file);
            } else {
                if (previewContainer) previewContainer.style.display = 'none';
            }
        });
    }

    const urlInput = document.getElementById('brandImageUrlInput');
    if (urlInput) {
        urlInput.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (val && previewImg && previewContainer) {
                previewImg.src = val;
                previewContainer.style.display = 'block';
            }
        });
    }
}

// ==========================================
// 💾 SAVE / EDIT / DELETE ACTIONS
// ==========================================

export async function handleBrandSubmit(e) {
    if (e) e.preventDefault();

    const submitBtn = document.getElementById('btnSaveBrandSubmit');
    const originalText = submitBtn ? submitBtn.innerHTML : 'Enregistrer';

    try {
        const id = document.getElementById('brandEditId')?.value.trim();
        const oldName = document.getElementById('brandOldName')?.value.trim();
        const name = document.getElementById('brandNameInput')?.value.trim();
        const description = document.getElementById('brandDescInput')?.value.trim();

        if (!name) {
            notify("Le nom de la marque est obligatoire.", "error");
            return;
        }

        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Enregistrement...';
        }

        let imageUrl = '';
        if (brandImageMode === 'upload') {
            const file = document.getElementById('brandImageFileInput')?.files[0];
            if (file) {
                notify("📤 Upload du logo de la marque...", "info");
                imageUrl = await uploadImage(file, 'wahbi-zoghbi/brands');
            } else {
                imageUrl = document.getElementById('brandImageUrlInput')?.value.trim() || '';
            }
        } else {
            imageUrl = document.getElementById('brandImageUrlInput')?.value.trim() || '';
        }

        if (id) {
            await updateBrand(id, { name, description, image: imageUrl }, oldName);
            notify(`✅ Marque "${name}" mise à jour avec succès!`, "success");
        } else {
            await addBrand({ name, description, image: imageUrl });
            notify(`✅ Marque "${name}" créée avec succès!`, "success");
        }

        toggleBrandForm(false);

    } catch (err) {
        console.error("❌ Erreur enregistrement marque:", err);
        notify(err.message || "Erreur lors de l'enregistrement de la marque", "error");
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalText;
        }
    }
}

export function editBrand(id) {
    const brand = allBrands.find(b => b.id === id);
    if (!brand) {
        notify("Marque introuvable.", "error");
        return;
    }
    toggleBrandForm(true, brand);
}

export async function deleteBrandAction(id) {
    const brand = allBrands.find(b => b.id === id);
    if (!brand) return;

    const count = productBrandCounts[brand.name] || 0;
    let confirmMsg = `Voulez-vous vraiment supprimer la marque "${brand.name}" ?`;
    if (count > 0) {
        confirmMsg = `⚠️ Attention : ${count} produit(s) sont associés à la marque "${brand.name}".\nSi vous supprimez cette marque, ces produits seront réaffectés à "Autre".\n\nVoulez-vous continuer ?`;
    }

    if (!confirm(confirmMsg)) return;

    try {
        notify(`Suppression de "${brand.name}"...`, "info");
        await deleteBrand(id, brand.name);
        notify(`✅ Marque "${brand.name}" supprimée avec succès!`, "success");
    } catch (err) {
        console.error("❌ Erreur suppression marque:", err);
        notify(`Erreur lors de la suppression : ${err.message}`, "error");
    }
}

// ==========================================
// 🔄 SYNCHRONIZE DROPDOWNS ACROSS PAGES
// ==========================================

export function syncBrandSelects() {
    const selectIds = ['productBrand', 'filterBrand', 'editProductBrand'];

    selectIds.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (!select) return;

        const currentValue = select.value;
        const isFilter = selectId === 'filterBrand';

        let html = isFilter ?
            `<option value="">Toutes les marques</option>` :
            `<option value="">Sélectionner une marque...</option>`;

        allBrands.forEach(brand => {
            html += `<option value="${escapeHtml(brand.name)}">${escapeHtml(brand.name)}</option>`;
        });

        const hasAutre = allBrands.some(b => (b.name || '').toLowerCase() === 'autre');
        if (!hasAutre && !isFilter) {
            html += `<option value="Autre">Autre</option>`;
        }

        select.innerHTML = html;

        if (currentValue) {
            // If the current product's brand isn't in the managed list, add it temporarily so it's not lost
            const exists = Array.from(select.options).some(opt => opt.value === currentValue);
            if (!exists) {
                const opt = document.createElement('option');
                opt.value = currentValue;
                opt.textContent = currentValue;
                select.appendChild(opt);
            }
            select.value = currentValue;
        }
    });
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ==========================================
// 🌐 GLOBAL WINDOW EXPORTS FOR HTML ONCLICK
// ==========================================
window.openBrandsModal = openBrandsModal;
window.closeBrandsModal = closeBrandsModal;
window.toggleBrandForm = toggleBrandForm;
window.setBrandImageMode = setBrandImageMode;
window.handleBrandSubmit = handleBrandSubmit;
window.editBrand = editBrand;
window.deleteBrandAction = deleteBrandAction;
window.filterBrandsList = filterBrandsList;

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBrandsManager);
} else {
    initBrandsManager();
}
