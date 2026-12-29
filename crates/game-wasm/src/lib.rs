#![cfg(target_arch = "wasm32")]
use game_core::*;
use wasm_bindgen::prelude::*;
#[wasm_bindgen]
pub struct Engine {
    world: Game,
    frame: [f32; 4],
}
#[wasm_bindgen]
impl Engine {
    #[wasm_bindgen(constructor)]
    pub fn new(seed: u32) -> Self {
        Self {
            world: Game {
                seed,
                ..Default::default()
            },
            frame: [0.; 4],
        }
    }
    pub fn send(&mut self, c: Command) -> Vec<String> {
        self.world.act(c)
    }
    pub fn quest(&self) -> usize {
        self.world.quest()
    }
    pub fn save(&self) -> String {
        self.world.save()
    }
    pub fn load(&mut self, s: &str) -> bool {
        if let Some(g) = Game::load(s) {
            self.world = g;
            true
        } else {
            false
        }
    }
    pub fn frame(&mut self) -> *const f32 {
        let g = &self.world;
        self.frame = [g.x as f32, g.y as f32, g.face as f32, g.minutes as f32];
        self.frame.as_ptr()
    }
}
