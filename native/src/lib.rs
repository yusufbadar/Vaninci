//! The loops of the painter's thread that run clearly faster here than in JavaScript. Each one is a copy of a TypeScript
//! function that stays in place as the reference and as the fallback (src/engine/native.ts finds them by name), and
//! tests/native.test.ts holds both to the same numbers, bit for bit. So: the same sums in the same order, and nothing
//! that two machines may round differently, like `exp`; that stays in TypeScript.
//!
//! No standard library, no allocator: everything lives in one block of memory whose places TypeScript asks for.
#![no_std]
#![cfg(target_arch = "wasm32")]

use core::arch::wasm32::*;
use core::ptr::{addr_of, addr_of_mut};

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { unreachable() }

/// How many sums there are, and room for how many rows of the table.
const SUMS: usize = 70;
const ROWS: usize = 640;

/// All that `add` reads and writes: `Sheet` in src/engine/scene/match.ts, which fills it in.
#[repr(C, align(16))]
struct Sheet {
    /// what a feature of a doodle, or its square, adds to every sum
    table: [f64; ROWS * SUMS],
    sums: [f64; SUMS],
    /// how many times each row counts, and where in the table it begins
    value: [f64; ROWS + 4],
    row: [u32; ROWS + 4],
}

static mut SHEET: Sheet = Sheet { table: [0.0; ROWS * SUMS], sums: [0.0; SUMS], value: [0.0; ROWS + 4], row: [0; ROWS + 4] };

/// Where the parts of `Sheet` lie; from 10 on, how much room there is.
#[no_mangle]
pub extern "C" fn place(part: u32) -> u32 {
    let s = addr_of!(SHEET);
    unsafe {
        match part {
            0 => addr_of!((*s).table) as u32,
            1 => addr_of!((*s).row) as u32,
            2 => addr_of!((*s).value) as u32,
            3 => addr_of!((*s).sums) as u32,
            10 => SUMS as u32,
            11 => ROWS as u32,
            _ => 0,
        }
    }
}

/// Adds the first `n` rows, each times its value, onto the sums, four rows at a time: `plain` in src/engine/scene/match.ts.
///
/// # Safety
/// `n` must not be larger than the room that `place` tells of, and every row must begin inside the table.
#[no_mangle]
pub unsafe extern "C" fn add(n: u32) {
    let s = addr_of_mut!(SHEET);
    let table = addr_of!((*s).table) as *const f64;
    let row = addr_of!((*s).row) as *const u32;
    let value = addr_of!((*s).value) as *const f64;
    let sums = addr_of_mut!((*s).sums) as *mut v128;
    for i in (0..n as usize).step_by(4) {
        let from = |q: usize| table.add(*row.add(i + q) as usize) as *const v128;
        let times = |q: usize| f64x2_splat(*value.add(i + q));
        let (a, b, c, d) = (from(0), from(1), from(2), from(3));
        let (p, q, r, t) = (times(0), times(1), times(2), times(3));
        for k in 0..SUMS / 2 {
            let two = f64x2_add(f64x2_mul(v128_load(a.add(k)), p), f64x2_mul(v128_load(b.add(k)), q));
            let four = f64x2_add(f64x2_add(two, f64x2_mul(v128_load(c.add(k)), r)), f64x2_mul(v128_load(d.add(k)), t));
            v128_store(sums.add(k), f64x2_add(v128_load(sums.add(k)), four));
        }
    }
}
