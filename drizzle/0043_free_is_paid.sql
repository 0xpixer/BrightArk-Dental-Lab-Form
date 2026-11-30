-- "Free" is no longer a payment status: free records are Paid with a 100% discount and a total of 0.
UPDATE idesign_orders SET payment_status = 'Paid', discount = '100%', total_amount = '0' WHERE payment_status = 'Free';
