//! How far a long piece of work is, for a window's bar (core/progress.py): `tick(done, total)` from the work, heard
//! only where a window watches it (`watch`). The terminal (`iy-rs`) watches nothing, so what it prints does not change.
//!
//! Bayram (2026-12-18): "yüklerken silerken bir progress bar çıksa harika olur" — the books added one by one, the parts
//! of the search index, the books deleted one by one at a reset. The hook is the thread's own: a window's worker
//! thread watches, the downloads beside it do not tick.

use std::cell::RefCell;

type Hook = Box<dyn Fn(u64, u64)>;

thread_local! {
    static HOOK: RefCell<Option<Hook>> = const { RefCell::new(None) };
}

/// Within `work`, every tick of this thread calls `hook(done, total)`.
pub fn watch<R>(hook: impl Fn(u64, u64) + 'static, work: impl FnOnce() -> R) -> R {
    let before = HOOK.with(|h| h.borrow_mut().replace(Box::new(hook)));
    let out = work();
    HOOK.with(|h| *h.borrow_mut() = before);
    out
}

/// The work has done `done` of `total` steps (said to a window watching this thread; nothing otherwise).
pub fn tick(done: usize, total: usize) {
    if total == 0 {
        return;
    }
    HOOK.with(|h| {
        if let Some(f) = h.borrow().as_ref() {
            f(done as u64, total as u64);
        }
    });
}
