
class Box {
    constructor(w, h, d, id, color, priority = 1) {
        this.w = Number(w);
        this.h = Number(h);
        this.d = Number(d);
        this.id = id;
        this.color = color;
        this.priority = Number(priority);
        this.x = 0;
        this.y = 0;
        this.z = 0;
        this.placed = false;
    }

    get volume() {
        return this.w * this.h * this.d;
    }
}

class Space {
    constructor(x, y, z, w, h, d) {
        this.x = x;
        this.y = y;
        this.z = z;
        this.w = w;
        this.h = h;
        this.d = d;
    }

    get volume() {
        return this.w * this.h * this.d;
    }

    // Check if box fits in this space (dimensions only)
    canFit(boxW, boxH, boxD) {
        return this.w >= boxW && this.h >= boxH && this.d >= boxD;
    }
}

class Packer {
    constructor(containerW, containerH, containerD) {
        this.containerW = containerW;
        this.containerH = containerH;
        this.containerD = containerD;
        this.spaces = [];
        this.placedBoxes = [];
        
        // Initial space is the whole container
        this.spaces.push(new Space(0, 0, 0, containerW, containerH, containerD));
    }

    pack(boxes) {
        // Sort boxes by a weighted score of Volume and Priority
        boxes.sort((a, b) => {
            const volA = a.w * a.h * a.d;
            const volB = b.w * b.h * b.d;
            const scoreA = volA * (a.priority || 1);
            const scoreB = volB * (b.priority || 1);
            
            if (scoreB !== scoreA) return scoreB - scoreA;
            return Math.max(b.w, b.h, b.d) - Math.max(a.w, a.h, a.d);
        });

        for (let box of boxes) {
            this.fitBox(box);
        }
        
        return this.placedBoxes;
    }

    fitBox(box) {
        let bestSpaceIndex = -1;
        let bestRotation = null; 
        
        // Sort spaces to fulfill gravity / stability needs
        this.spaces.sort((a, b) => {
            if (a.y !== b.y) return a.y - b.y; // Lowest Y first
            if (a.z !== b.z) return a.z - b.z;
            return a.x - b.x;
        });

        for (let i = 0; i < this.spaces.length; i++) {
            const space = this.spaces[i];
            
            // Try all 6 possible rotations
            const rotations = [
                [box.w, box.h, box.d],
                [box.w, box.d, box.h],
                [box.h, box.w, box.d],
                [box.h, box.d, box.w],
                [box.d, box.w, box.h],
                [box.d, box.h, box.w]
            ];

            for (const r of rotations) {
                if (space.canFit(r[0], r[1], r[2])) {
                    bestSpaceIndex = i;
                    bestRotation = r;
                    break; 
                }
            }

            if (bestSpaceIndex !== -1) {
                break;
            }
        }

        if (bestSpaceIndex !== -1) {
            let space = this.spaces[bestSpaceIndex];
            
            // Apply rotation
            box.w = bestRotation[0];
            box.h = bestRotation[1];
            box.d = bestRotation[2];

            // Place box
            box.x = space.x;
            box.y = space.y;
            box.z = space.z;
            box.placed = true;
            this.placedBoxes.push(box);

            // Remove used space
            this.spaces.splice(bestSpaceIndex, 1);

            // Split space (Gravity/Support logic)
            // Space 1 (Right)
            if (space.w - box.w > 0) {
                this.spaces.push(new Space(
                    space.x + box.w, space.y, space.z,
                    space.w - box.w, space.h, space.d
                ));
            }

            // Space 2 (Front)
            if (space.d - box.d > 0) {
                this.spaces.push(new Space(
                    space.x, space.y, space.z + box.d,
                    box.w, space.h, space.d - box.d
                ));
            }
            
            // Space 3 (Top) - Restricted support
            if (space.h - box.h > 0) {
                this.spaces.push(new Space(
                    space.x, space.y + box.h, space.z,
                    box.w, space.h - box.h, box.d
                ));
            }
        }
    }
}

export default Packer;
