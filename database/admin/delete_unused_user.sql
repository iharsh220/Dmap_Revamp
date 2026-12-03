-- Install in the DMap 3 database. Run CALL outside another transaction.
-- Existing foreign keys still protect project, attachment and business history.
DELIMITER $$
CREATE OR REPLACE PROCEDURE dmap_delete_unused_user(
    IN p_user_id INT UNSIGNED,
    IN p_expected_email VARCHAR(100)
)
SQL SECURITY INVOKER
MODIFIES SQL DATA
BEGIN
    DECLARE matched_user_id INT UNSIGNED DEFAULT NULL;

    DECLARE CONTINUE HANDLER FOR NOT FOUND SET matched_user_id = NULL;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;
    SELECT id INTO matched_user_id
    FROM users
    WHERE id = p_user_id AND email = p_expected_email
    FOR UPDATE;

    IF matched_user_id IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'User ID and email do not match. No user deleted.';
    END IF;

    DELETE FROM user_divisions WHERE user_id = matched_user_id;
    DELETE FROM users WHERE id = matched_user_id;
    COMMIT;
END$$
DELIMITER ;
