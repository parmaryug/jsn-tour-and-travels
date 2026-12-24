-- Run this ONCE in phpMyAdmin -> tour_booking -> SQL tab
ALTER TABLE vehicles
    ADD COLUMN vehicle_number VARCHAR(20) NULL,
    ADD COLUMN image VARCHAR(100) NULL;

-- Sample vehicle numbers (Surat = GJ 05). Replace with the real numbers of your vehicles.
UPDATE vehicles SET vehicle_number = 'GJ 05 CD 4521', image = 'innova.jpg'    WHERE name = 'Toyota Innova';
UPDATE vehicles SET vehicle_number = 'GJ 05 EF 7788', image = 'dzire.jpg'     WHERE name = 'Maruti Swift Dzire';
UPDATE vehicles SET vehicle_number = 'GJ 05 GH 3090', image = 'traveller.jpg' WHERE name = 'Force Traveller';
UPDATE vehicles SET vehicle_number = 'GJ 05 JK 6612', image = 'ertiga.jpg'    WHERE name = 'Maruti Suzuki Ertiga';
